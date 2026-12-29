import mongoose from 'mongoose';
import { MallOrder } from '../models/MallOrder.js';
import { MallSetting } from '../models/Setting.js';
import { MoneyEntry, MONEY_ACCOUNTS } from '../models/MoneyEntry.js';
import { CourierSettlement } from '../models/CourierSettlement.js';
import { HttpError } from '../../utils/httpError.js';
import { karachiDayKey } from './analyticsDay.js';

/**
 * Money module (Admin → Money): cash in / cash out for the owner.
 *
 * Where money comes from:
 * - COD parcels: the courier collects from the customer and pays us later by bank transfer (a settlement).
 * - Online payments: JazzCash / EasyPaisa / bank advances confirmed in Orders go straight to that account.
 * - Cash book rows typed by the owner: capital, other income, expenses, withdrawals, transfers.
 */

export const DEFAULT_COURIERS = [
  { name: 'TCS', trackUrl: '' },
  { name: 'PostEx', trackUrl: '' },
  { name: 'Own rider', trackUrl: '' },
];

export const DEFAULT_EXPENSE_TYPES = ['Fuel', 'Packing', 'Stock purchase', 'Rent', 'Salary', 'Ads', 'Courier', 'Refund', 'Other'];

export async function loadMoneySettings() {
  const doc = await MallSetting.findOne({ key: 'money' }).lean();
  const raw = doc?.value || {};
  const couriers = Array.isArray(raw.couriers) && raw.couriers.length ? raw.couriers : DEFAULT_COURIERS;
  const expenseTypes = Array.isArray(raw.expenseTypes) && raw.expenseTypes.length ? raw.expenseTypes : DEFAULT_EXPENSE_TYPES;
  return {
    couriers: couriers.map((c) => ({ name: String(c.name || '').trim(), trackUrl: String(c.trackUrl || '').trim() })).filter((c) => c.name),
    expenseTypes: expenseTypes.map((t) => String(t).trim()).filter(Boolean),
  };
}

export async function saveMoneySettings(value) {
  await MallSetting.findOneAndUpdate({ key: 'money' }, { $set: { value } }, { upsert: true });
  return loadMoneySettings();
}

const round = (n) => Math.round(Number(n) || 0);
const dayOf = (date) => (date ? karachiDayKey(new Date(date)) : '');

/** Money that came in online for this order (advance or a full wallet/bank payment), and where. */
export function onlinePart(order) {
  const p = order.payment || {};
  if (!p.method || p.method === 'cod') return 0;
  if ((p.advancePercent || 0) > 0) return p.advanceStatus === 'verified' ? round(p.advanceAmount) : 0;
  return p.status === 'paid' ? round(order.total) : 0;
}

/** What the rider still has to collect at the door. Nothing once the order is paid in full. */
export function cashToCollect(order) {
  if (order.payment?.status === 'paid') return 0;
  return Math.max(0, round(order.total) - onlinePart(order));
}

/** What the courier owes us for this parcel: the exact cash we told PostEx to collect, when booked from here. */
export function courierDue(order) {
  const postex = order.shipping?.postex;
  if (postex?.booked && postex.codAmount != null && postex.trackingNumber === order.shipping.trackingNumber) return round(postex.codAmount);
  return Math.max(0, round(order.total) - onlinePart(order));
}

function ageDays(date) {
  if (!date) return 0;
  return Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 86400000));
}

/** Parcels whose money is still with a courier (delivered, not yet paid to us) and parcels on the way. */
export async function courierPending() {
  const orders = await MallOrder.find({
    status: { $in: ['shipped', 'delivered'] },
    $or: [{ 'settlement.batch': null }, { 'settlement.batch': { $exists: false } }],
  })
    .select('orderNumber status total payment shipping customer.name customer.city createdAt updatedAt')
    .sort({ 'shipping.deliveredAt': 1, updatedAt: 1 })
    .lean();
  const byCourier = new Map();
  const unassigned = { delivered: 0, amount: 0 };
  for (const order of orders) {
    const due = courierDue(order);
    if (due <= 0) continue;
    const courier = String(order.shipping?.courier || '').trim();
    if (!courier) {
      if (order.status === 'delivered') {
        unassigned.delivered += 1;
        unassigned.amount += due;
      }
      continue;
    }
    if (!byCourier.has(courier)) {
      byCourier.set(courier, { courier, owed: 0, owedCount: 0, oldestDays: 0, onTheWay: 0, onTheWayCount: 0, orders: [] });
    }
    const row = byCourier.get(courier);
    if (order.status === 'delivered') {
      const deliveredAt = order.shipping?.deliveredAt || order.updatedAt;
      row.owed += due;
      row.owedCount += 1;
      row.oldestDays = Math.max(row.oldestDays, ageDays(deliveredAt));
      row.orders.push({
        id: String(order._id),
        orderNumber: order.orderNumber,
        name: order.customer?.name || '',
        city: order.customer?.city || '',
        trackingNumber: order.shipping?.trackingNumber || '',
        due,
        deliveredOn: dayOf(deliveredAt),
        days: ageDays(deliveredAt),
      });
    } else {
      row.onTheWay += due;
      row.onTheWayCount += 1;
    }
  }
  const couriers = [...byCourier.values()].sort((a, b) => b.owed - a.owed);
  return {
    couriers,
    totalOwed: couriers.reduce((sum, c) => sum + c.owed, 0),
    totalOnTheWay: couriers.reduce((sum, c) => sum + c.onTheWay, 0),
    unassigned,
  };
}

/** Record one courier payment for many delivered parcels. All parcels are marked paid together, or none. */
export async function createSettlement({ courier, date, received, account, reference, note, orderIds }) {
  const ids = [...new Set(orderIds.map(String))];
  if (!ids.every((id) => mongoose.isValidObjectId(id))) throw new HttpError(400, 'Some parcels were not found.');
  const orders = await MallOrder.find({ _id: { $in: ids } }).lean();
  if (orders.length !== ids.length) throw new HttpError(400, 'Some parcels were not found.');
  for (const order of orders) {
    if (order.settlement?.batch) throw new HttpError(409, `${order.orderNumber} is already paid by the courier.`);
    if (order.status !== 'delivered') throw new HttpError(400, `${order.orderNumber} is not delivered yet.`);
    if (String(order.shipping?.courier || '').trim() !== courier) {
      throw new HttpError(400, `${order.orderNumber} was sent with ${order.shipping?.courier || 'no courier'}, not ${courier}.`);
    }
  }
  const lines = orders.map((order) => ({ order: order._id, orderNumber: order.orderNumber, expected: courierDue(order) }));
  const expected = lines.reduce((sum, line) => sum + line.expected, 0);
  const settlement = await CourierSettlement.create({
    courier,
    date,
    received: round(received),
    expected,
    account,
    reference,
    note,
    orders: lines,
  });
  // Only parcels that are still unpaid get this batch; if another payment took one meanwhile, undo everything.
  const result = await MallOrder.updateMany(
    { _id: { $in: ids }, $or: [{ 'settlement.batch': null }, { 'settlement.batch': { $exists: false } }] },
    { $set: { 'settlement.batch': settlement._id, 'settlement.date': date, 'payment.status': 'paid' } }
  );
  if (result.modifiedCount !== ids.length) {
    await MallOrder.updateMany({ 'settlement.batch': settlement._id }, { $set: { 'settlement.batch': null, 'settlement.date': '' } });
    await settlement.deleteOne();
    throw new HttpError(409, 'Some parcels were just marked paid. Refresh and try again.');
  }
  for (const line of lines) {
    await MallOrder.updateOne({ _id: line.order }, { $set: { 'settlement.expected': line.expected } });
  }
  return presentSettlement(settlement.toObject());
}

/** Undo a courier payment typed by mistake: its parcels become "money with courier" again. */
export async function deleteSettlement(id) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Payment not found.');
  const settlement = await CourierSettlement.findById(id);
  if (!settlement) throw new HttpError(404, 'Payment not found.');
  const batch = { 'settlement.batch': settlement._id };
  const clear = { 'settlement.batch': null, 'settlement.date': '', 'settlement.expected': 0 };
  // Orders with a confirmed advance go back to 'partial', plain COD orders to 'pending'.
  await MallOrder.updateMany(
    { ...batch, 'payment.advanceStatus': 'verified', 'payment.advancePercent': { $gt: 0 } },
    { $set: { ...clear, 'payment.status': 'partial' } }
  );
  await MallOrder.updateMany(batch, { $set: { ...clear, 'payment.status': 'pending' } });
  await settlement.deleteOne();
}

export function presentSettlement(row) {
  return {
    id: String(row._id),
    courier: row.courier,
    date: row.date,
    received: row.received,
    expected: row.expected,
    difference: row.expected - row.received,
    account: row.account,
    reference: row.reference || '',
    note: row.note || '',
    orders: (row.orders || []).map((line) => ({ orderNumber: line.orderNumber, expected: line.expected })),
    createdAt: row.createdAt,
  };
}

export function presentEntry(row) {
  return {
    id: String(row._id),
    date: row.date,
    kind: row.kind,
    category: row.category || '',
    amount: row.amount,
    account: row.account,
    toAccount: row.toAccount || '',
    note: row.note || '',
    createdAt: row.createdAt,
  };
}

/** Online money rows (one per order) within dates, for the summary, balances and the cash book. */
async function onlineRows(range) {
  const orders = await MallOrder.find({
    'payment.method': { $in: ['jazzcash', 'easypaisa', 'bank'] },
    $or: [{ 'payment.advanceStatus': 'verified' }, { 'payment.status': 'paid' }],
  })
    .select('orderNumber total payment createdAt updatedAt customer.name')
    .lean();
  const rows = [];
  for (const order of orders) {
    const amount = onlinePart(order);
    if (amount <= 0) continue;
    const date = dayOf(order.payment?.receivedAt || order.updatedAt || order.createdAt);
    if (range && (date < range.from || date > range.to)) continue;
    rows.push({ date, amount, account: order.payment.method, orderNumber: order.orderNumber, name: order.customer?.name || '' });
  }
  return rows;
}

/** Balance of each account, all time. */
export async function accountBalances() {
  const balances = Object.fromEntries(MONEY_ACCOUNTS.map((a) => [a, 0]));
  const entries = await MoneyEntry.find({}).select('kind amount account toAccount').lean();
  for (const e of entries) {
    if (e.kind === 'capital' || e.kind === 'income') balances[e.account] += e.amount;
    else if (e.kind === 'expense' || e.kind === 'withdrawal') balances[e.account] -= e.amount;
    else if (e.kind === 'transfer') {
      balances[e.account] -= e.amount;
      if (e.toAccount) balances[e.toAccount] += e.amount;
    }
  }
  const settlements = await CourierSettlement.find({}).select('received account').lean();
  for (const s of settlements) balances[s.account || 'bank'] += s.received;
  for (const row of await onlineRows(null)) balances[row.account] += row.amount;
  return balances;
}

/** Totals for a date range (Pakistan dates, inclusive). */
export async function moneySummary({ from, to }) {
  const range = { from, to };
  const [entries, settlements, online, pending, balances, sales] = await Promise.all([
    MoneyEntry.find({ date: { $gte: from, $lte: to } }).lean(),
    CourierSettlement.find({ date: { $gte: from, $lte: to } }).lean(),
    onlineRows(range),
    courierPending(),
    accountBalances(),
    salesInRange(range),
  ]);
  const sum = (list, pick = (x) => x.amount) => list.reduce((total, x) => total + (pick(x) || 0), 0);
  const capital = sum(entries.filter((e) => e.kind === 'capital'));
  const otherIncome = sum(entries.filter((e) => e.kind === 'income'));
  const expenses = entries.filter((e) => e.kind === 'expense');
  const withdrawals = sum(entries.filter((e) => e.kind === 'withdrawal'));
  const fromCouriers = sum(settlements, (s) => s.received);
  const courierKept = sum(settlements, (s) => s.expected - s.received);
  const onlineIn = sum(online);
  const byType = new Map();
  for (const e of expenses) byType.set(e.category || 'Other', (byType.get(e.category || 'Other') || 0) + e.amount);
  const byCourier = new Map();
  for (const s of settlements) byCourier.set(s.courier, (byCourier.get(s.courier) || 0) + s.received);
  const expenseTotal = sum(expenses);
  const salesIn = fromCouriers + onlineIn;
  return {
    from,
    to,
    sales,
    cashIn: { fromCouriers, online: onlineIn, otherIncome, total: salesIn + otherIncome },
    cashOut: { expenses: expenseTotal, withdrawals, total: expenseTotal + withdrawals },
    net: salesIn + otherIncome - expenseTotal - withdrawals,
    capital,
    courierKept,
    expensesByType: [...byType.entries()].map(([type, amount]) => ({ type, amount })).sort((a, b) => b.amount - a.amount),
    receivedByCourier: [...byCourier.entries()].map(([courier, amount]) => ({ courier, amount })).sort((a, b) => b.amount - a.amount),
    pending: {
      totalOwed: pending.totalOwed,
      totalOnTheWay: pending.totalOnTheWay,
      couriers: pending.couriers.map(({ orders, ...rest }) => rest),
      unassigned: pending.unassigned,
    },
    balances,
    totalBalance: Object.values(balances).reduce((a, b) => a + b, 0),
  };
}

/** Orders placed in the range (not cancelled) and orders delivered in the range. */
async function salesInRange(range) {
  const orders = await MallOrder.find({ status: { $ne: 'cancelled' } })
    .select('total status createdAt updatedAt shipping.deliveredAt')
    .lean();
  let placed = 0;
  let placedCount = 0;
  let delivered = 0;
  let deliveredCount = 0;
  for (const order of orders) {
    const placedOn = dayOf(order.createdAt);
    if (placedOn >= range.from && placedOn <= range.to) {
      placed += round(order.total);
      placedCount += 1;
    }
    if (order.status === 'delivered') {
      const on = dayOf(order.shipping?.deliveredAt || order.updatedAt);
      if (on >= range.from && on <= range.to) {
        delivered += round(order.total);
        deliveredCount += 1;
      }
    }
  }
  return { placed, placedCount, delivered, deliveredCount };
}

/** Every money movement in the range, newest first: typed rows, courier payments, online payments. */
export async function cashBook({ from, to }) {
  const [entries, settlements, online] = await Promise.all([
    MoneyEntry.find({ date: { $gte: from, $lte: to } }).lean(),
    CourierSettlement.find({ date: { $gte: from, $lte: to } }).lean(),
    onlineRows({ from, to }),
  ]);
  const rows = [
    ...entries.map((e) => ({
      source: 'entry',
      id: String(e._id),
      date: e.date,
      kind: e.kind,
      label: e.kind === 'transfer' ? `Transfer ${e.account} → ${e.toAccount}` : e.category || e.kind,
      note: e.note || '',
      account: e.account,
      toAccount: e.toAccount || '',
      in: e.kind === 'capital' || e.kind === 'income' ? e.amount : 0,
      out: e.kind === 'expense' || e.kind === 'withdrawal' ? e.amount : 0,
      amount: e.amount,
      createdAt: e.createdAt,
    })),
    ...settlements.map((s) => ({
      source: 'settlement',
      id: String(s._id),
      date: s.date,
      kind: 'courier',
      label: `${s.courier} payment · ${s.orders.length} parcel${s.orders.length === 1 ? '' : 's'}`,
      note: [s.reference, s.expected > s.received ? `courier kept Rs ${s.expected - s.received}` : ''].filter(Boolean).join(' · '),
      account: s.account,
      in: s.received,
      out: 0,
      amount: s.received,
      createdAt: s.createdAt,
    })),
    ...online.map((o) => ({
      source: 'online',
      id: o.orderNumber,
      date: o.date,
      kind: 'online',
      label: `Online payment · ${o.orderNumber}`,
      note: o.name,
      account: o.account,
      in: o.amount,
      out: 0,
      amount: o.amount,
      createdAt: null,
    })),
  ];
  rows.sort((a, b) => (a.date === b.date ? String(b.createdAt || '').localeCompare(String(a.createdAt || '')) : b.date.localeCompare(a.date)));
  return rows;
}

export function todayKey() {
  return karachiDayKey(new Date());
}
