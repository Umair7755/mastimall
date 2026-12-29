import { MallOrder } from '../models/MallOrder.js';
import { Product } from '../models/Product.js';
import { MallSetting } from '../models/Setting.js';
import { HttpError } from '../../utils/httpError.js';
import { karachiDayKey } from './analyticsDay.js';
import { bumpOrdersRevision } from './catalogRevision.js';
import { syncLoyaltyForOrder } from './loyalty.js';
import { cashToCollect, loadMoneySettings } from './money.js';
import { isPkMobile, normalizePhone } from './phone.js';
import { PostexError, postexApi, postexConfigured } from './postexApi.js';
import { CLOSED_PHASES, MOVING_PHASES, WAITING_PHASES, adminLabel, isPostex, nextOrderStatus, parsePkTime, phaseOf, readEvents } from './postexStatus.js';
import { refundOrderCredits } from './rewards.js';

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
/** Parcels older than this are not checked any more. */
const FOLLOW_DAYS = 60;
/** A booking that has not finished after this long lost its answer (e.g. the server restarted). */
const CLAIM_MS = 2 * MINUTE;
const UNKNOWN_NUMBER = 'PostEx does not know this tracking number.';
const BOOKABLE = ['new', 'confirmed', 'packed'];

const POSTEX_NAME = /^\s*post\s*-?\s*ex\s*$/i;
const NO_TRACKING = { $or: [{ 'shipping.trackingNumber': { $exists: false } }, { 'shipping.trackingNumber': { $in: [null, ''] } }] };

const clean = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const amount = (value) => (value === null || value === '' || value === undefined || !Number.isFinite(Number(value)) ? undefined : Number(value));

/* ---------- settings and cities ---------- */

export async function loadPostexSettings() {
  const value = (await MallSetting.findOne({ key: 'postex' }).lean())?.value || {};
  return {
    pickupAddressCode: clean(value.pickupAddressCode, 60),
    pickupAddress: clean(value.pickupAddress, 300),
    returnAddressCode: clean(value.returnAddressCode, 60),
    returnAddress: clean(value.returnAddress, 300),
  };
}

/** Either code can be saved on its own. Empty means "PostEx's default". */
export async function savePostexSettings({ pickupAddressCode, returnAddressCode }) {
  const next = await loadPostexSettings();
  const rows = pickupAddressCode || returnAddressCode ? await accountAddresses() : [];
  const pick = (code, isReturn) => {
    if (!code) return '';
    const row = rows.find((item) => item.code === code && item.isReturn === isReturn);
    if (!row) throw new HttpError(400, 'That address is not on your PostEx account any more. Pick another one.');
    return row.address;
  };
  if (pickupAddressCode !== undefined) Object.assign(next, { pickupAddress: pick(pickupAddressCode, false), pickupAddressCode });
  if (returnAddressCode !== undefined) Object.assign(next, { returnAddress: pick(returnAddressCode, true), returnAddressCode });
  await MallSetting.findOneAndUpdate({ key: 'postex' }, { $set: { value: next } }, { upsert: true });
  return next;
}

/** Every address on the PostEx account. `isReturn`: where undelivered parcels come back to. */
export async function accountAddresses() {
  const seen = new Set();
  return (await postexApi.addresses())
    .map((row) => ({
      code: clean(row.addressCode, 60),
      city: clean(row.cityName, 60),
      address: clean(row.address, 300),
      isDefault: /default/i.test(row.addressType || ''),
      isReturn: /return/i.test(row.addressType || ''),
    }))
    .filter((row) => {
      const key = `${row.isReturn}:${row.code}`;
      if (!row.code || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/**
 * Where PostEx collects. The guide calls the address code optional, but the live API refuses a booking
 * without one, so "default address" has to be looked up and sent like any other.
 */
async function pickupPoint() {
  const settings = await loadPostexSettings();
  if (settings.pickupAddressCode) return { code: settings.pickupAddressCode, address: settings.pickupAddress };
  const rows = (await accountAddresses()).filter((row) => !row.isReturn);
  const row = rows.find((item) => item.isDefault) || (rows.length === 1 ? rows[0] : null);
  if (row) return { code: row.code, address: [row.city, row.address].filter(Boolean).join(' · ') };
  throw new HttpError(
    400,
    rows.length ? 'Choose where PostEx collects from first: Admin → PostEx.' : 'Your PostEx account has no pickup address. Add one in the PostEx portal first.'
  );
}

let cityCache = { at: 0, list: [] };

/** Cities PostEx delivers to, spelled its way. Kept for a day: the list hardly changes. */
export async function deliveryCities() {
  if (cityCache.list.length && Date.now() - cityCache.at < DAY) return cityCache.list;
  const yes = (value) => value === true || String(value).toLowerCase() === 'true';
  const names = (await postexApi.cities()).filter((row) => yes(row.isDeliveryCity)).map((row) => clean(row.operationalCityName, 80));
  const list = [...new Set(names.filter(Boolean))].sort((a, b) => a.localeCompare(b));
  if (!list.length) throw new HttpError(502, 'PostEx did not send its city list. Try again in a few minutes.');
  cityCache = { at: Date.now(), list };
  return list;
}

const cityKey = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');

export function matchCity(cities, wanted) {
  const key = cityKey(wanted);
  return key ? cities.find((city) => cityKey(city) === key) || '' : '';
}

/* ---------- booking ---------- */

async function findOrder(id) {
  const order = await MallOrder.findById(id);
  if (!order) throw new HttpError(404, 'Order not found');
  return order;
}

/** Why this order cannot be booked right now, or ''. */
function bookingBlock(order) {
  if (order.shipping?.trackingNumber) return 'This order already has a tracking number.';
  if (!BOOKABLE.includes(order.status)) return `This order is ${order.status}, so it cannot be booked.`;
  if (order.payment?.advanceStatus === 'pending') return 'Verify or reject the advance payment first, so the rider collects the right amount.';
  if (!isPkMobile(order.customer?.phone)) return 'The customer’s phone number is not a valid 03XX mobile number.';
  if (!clean(order.customer?.address, 10)) return 'This order has no delivery address.';
  return '';
}

function bookingDefaults(order) {
  const items = order.items || [];
  const detail = items.map((item) => `${item.qty} x ${clean(item.title, 70)}`).join(', ');
  return {
    codAmount: cashToCollect(order),
    pieces: Math.max(1, items.reduce((sum, item) => sum + (item.qty || 0), 0)),
    detail: clean(detail, 250),
    notes: clean([order.fragile ? 'FRAGILE - handle with care.' : '', order.customer?.notes].filter(Boolean).join(' '), 200),
  };
}

/** Parcel weight in kg from the products, or null when any of them has no weight saved: the admin types it. */
async function savedWeight(order) {
  const items = order.items || [];
  const products = await Product.find({ _id: { $in: items.map((item) => item.product).filter(Boolean) } }).select('weightGrams').lean();
  const grams = new Map(products.map((row) => [String(row._id), row.weightGrams || 0]));
  let total = 0;
  for (const item of items) {
    const each = grams.get(String(item.product)) || 0;
    if (!each) return null;
    total += each * (item.qty || 0);
  }
  return total ? Math.max(0.1, Math.ceil(total / 100) / 10) : null;
}

/** Everything the "Book with PostEx" form needs. */
export async function bookingQuote(id) {
  const order = await findOrder(id);
  const [cities, pickup, settings] = await Promise.all([deliveryCities(), pickupPoint(), loadPostexSettings()]);
  const pay = order.payment || {};
  const defaults = bookingDefaults(order);
  const unpaidWallet = pay.method && pay.method !== 'cod' && pay.status !== 'paid' && !(pay.advancePercent > 0);
  return {
    ...defaults,
    weight: await savedWeight(order),
    pickup: pickup.address,
    returnTo: settings.returnAddress,
    city: matchCity(cities, order.customer?.city),
    customerCity: order.customer?.city || '',
    cities,
    blocked: bookingBlock(order),
    warning:
      unpaidWallet && defaults.codAmount > 0
        ? 'This order was paid online but the payment is not confirmed, so the rider will collect the full amount. If the money arrived, mark the order paid first.'
        : '',
    uncertain: Boolean(order.shipping?.postex?.uncertainSince),
  };
}

/** PostEx's name as written in Finance → Settings, so its parcels land in the right courier's payments. */
async function courierName() {
  const { couriers } = await loadMoneySettings();
  return couriers.find((row) => POSTEX_NAME.test(row.name))?.name || 'PostEx';
}

/**
 * An earlier booking lost its answer: look in PostEx's own list for a live parcel with this order number.
 * Throws when PostEx cannot be asked, because booking blind could send two riders.
 */
async function findLostBooking(order) {
  const since = new Date(order.shipping.postex.uncertainSince).getTime();
  let rows;
  try {
    rows = await postexApi.listOrders(karachiDayKey(new Date(since - DAY)), karachiDayKey(new Date(Date.now() + DAY)));
  } catch (error) {
    if (error.kind === 'setup') throw error;
    throw new HttpError(
      502,
      'The last booking got no answer, and PostEx cannot tell us yet whether it was made. Try again in a few minutes, or look for this order number in the PostEx portal and type its tracking number here.'
    );
  }
  const gone = new Set(order.shipping.postex.previous || []);
  return rows.find((row) => {
    const number = clean(row.trackingNumber, 80);
    return number && !gone.has(number) && clean(row.orderRefNumber, 60) === order.orderNumber && !['unassigned', 'expired'].includes(phaseOf(row.transactionStatus));
  });
}

/**
 * Book one order. PostEx has no protection against booking twice, so we keep our own: only one booking can
 * run per order, and if an answer is ever lost the next try first looks the order up at PostEx.
 */
export async function bookOrder(id, input) {
  const before = await findOrder(id);
  const blocked = bookingBlock(before);
  if (blocked) throw new HttpError(400, blocked);
  const city = matchCity(await deliveryCities(), input.city);
  if (!city) throw new HttpError(400, 'Pick a city from the PostEx list.');
  const [pickup, courier, settings] = await Promise.all([pickupPoint(), courierName(), loadPostexSettings()]);

  const now = new Date();
  const order = await MallOrder.findOneAndUpdate(
    {
      _id: before._id,
      status: { $in: BOOKABLE },
      $and: [
        NO_TRACKING,
        { $or: [{ 'shipping.postex.claimedAt': { $exists: false } }, { 'shipping.postex.claimedAt': null }, { 'shipping.postex.claimedAt': { $lt: new Date(now.getTime() - CLAIM_MS) } }] },
      ],
    },
    { $set: { 'shipping.postex.claimedAt': now, 'shipping.postex.uncertainSince': before.shipping?.postex?.uncertainSince || now } },
    { new: true }
  );
  if (!order) throw new HttpError(409, 'This order is being booked right now. Wait a moment and refresh.');

  const release = (cleared) =>
    MallOrder.updateOne(
      { _id: order._id, 'shipping.postex.claimedAt': now },
      { $unset: { 'shipping.postex.claimedAt': 1, ...(cleared ? { 'shipping.postex.uncertainSince': 1 } : {}) } }
    );

  // Checked again on the claimed copy: the advance may have changed since the form was opened.
  const defaults = bookingDefaults(order);
  const problem =
    bookingBlock(order) ||
    (input.codAmount !== defaults.codAmount ? `The amount to collect is now Rs ${defaults.codAmount}. Check it and book again.` : '');
  const wasUncertain = Boolean(before.shipping?.postex?.uncertainSince);
  if (problem) {
    await release(!wasUncertain);
    throw new HttpError(409, problem);
  }

  let created = null;
  let codAmount = defaults.codAmount;
  let recovered = false;
  if (wasUncertain) {
    try {
      const found = await findLostBooking(order);
      if (found) {
        recovered = true;
        created = { trackingNumber: found.trackingNumber, orderStatus: found.transactionStatus };
        codAmount = amount(found.invoicePayment) ?? codAmount;
      }
    } catch (error) {
      await release(false);
      throw error;
    }
  }

  if (!created) {
    try {
      created = await postexApi.createOrder({
        orderRefNumber: order.orderNumber,
        orderType: 'Normal',
        invoicePayment: codAmount,
        customerName: clean(order.customer.name, 100),
        customerPhone: normalizePhone(order.customer.phone),
        deliveryAddress: clean(order.customer.address, 300),
        cityName: city,
        orderDetail: defaults.detail,
        transactionNotes: clean(input.notes, 200),
        items: input.pieces,
        invoiceDivision: input.parcels,
        bookingWeight: input.weight,
        pickupAddressCode: pickup.code,
        ...(settings.returnAddressCode ? { returnAddressCode: settings.returnAddressCode } : {}),
      });
      if (!clean(created.trackingNumber, 80)) throw new PostexError('uncertain', 'PostEx did not send a tracking number.');
    } catch (error) {
      const lost = !(error instanceof PostexError) || error.kind === 'uncertain';
      await release(!lost);
      if (!lost) throw error;
      throw new HttpError(502, `${error.message} This parcel may or may not be booked. Press Book again: we check with PostEx first, so it is never booked twice.`);
    }
  }

  const trackingNumber = clean(created.trackingNumber, 80);
  const status = clean(created.orderStatus, 60) || 'UnBooked';
  await MallOrder.updateOne(
    { _id: order._id },
    {
      $set: {
        'shipping.courier': courier,
        'shipping.trackingNumber': trackingNumber,
        'shipping.postex': {
          trackingNumber,
          booked: true,
          bookedAt: new Date(),
          codAmount,
          invoicePayment: codAmount,
          city,
          weight: input.weight,
          status,
          phase: phaseOf(status),
          events: [],
          syncedAt: new Date(),
          previous: order.shipping.postex?.previous || [],
        },
      },
    }
  );
  await MallOrder.updateOne({ _id: order._id, status: 'new' }, { $set: { status: 'confirmed' } });
  bumpOrdersRevision().catch(() => {});
  return { order: await findOrder(id), recovered };
}

/** Take back a booking PostEx has not collected yet. The order itself stays open. */
export async function cancelBooking(id) {
  const order = await findOrder(id);
  const trackingNumber = requireParcel(order);
  if (MOVING_PHASES.includes(order.shipping.postex?.phase)) {
    throw new HttpError(400, 'PostEx already has this parcel, so the booking cannot be cancelled. Ask them to return it instead.');
  }
  if (['delivered', 'returned'].includes(order.shipping.postex?.phase)) throw new HttpError(400, 'This parcel is already finished.');
  try {
    await postexApi.cancel(trackingNumber);
  } catch (error) {
    // Not on their side any more: nothing left to cancel.
    if (error.kind !== 'notfound') throw error;
  }
  await MallOrder.updateOne(
    { _id: order._id, 'shipping.trackingNumber': trackingNumber },
    {
      $set: {
        'shipping.trackingNumber': '',
        'shipping.courier': '',
        'shipping.postex': { previous: [...(order.shipping.postex?.previous || []), trackingNumber] },
      },
    }
  );
  bumpOrdersRevision().catch(() => {});
  return findOrder(id);
}

function requireParcel(order) {
  const { courier, trackingNumber } = order.shipping || {};
  if (!isPostex(courier) || !trackingNumber) throw new HttpError(400, 'This order has no PostEx parcel.');
  return trackingNumber;
}

/** Changing the number by hand would leave the real parcel running without anyone following it. */
export function assertCourierEditable(order) {
  const postex = order.shipping?.postex;
  if (postex?.booked && postex.trackingNumber && postex.trackingNumber === order.shipping.trackingNumber && !CLOSED_PHASES.includes(postex.phase)) {
    throw new HttpError(409, 'This parcel is booked with PostEx. Cancel the PostEx booking first, then change the courier.');
  }
}

/* ---------- tracking ---------- */

/** Pick what we keep from a PostEx tracking answer. */
function readTracking(order, data) {
  const old = order.shipping.postex?.trackingNumber === order.shipping.trackingNumber ? order.shipping.postex : null;
  const status = clean(data.transactionStatus, 60);
  const fields = {
    trackingNumber: order.shipping.trackingNumber,
    status,
    phase: phaseOf(status),
    invoicePayment: amount(data.invoicePayment),
    fee: amount(data.transactionFee),
    tax: amount(data.transactionTax),
    syncedAt: new Date(),
  };
  if (Array.isArray(data.transactionStatusHistory)) {
    fields.events = readEvents(data.transactionStatusHistory, old?.events || [], Boolean(old?.syncedAt));
  }
  return fields;
}

const lastTime = (events, code) => [...(events || [])].reverse().find((row) => row.code === code && row.at)?.at || null;

/** Move our order along with the parcel, once, with the same follow-ups as when an admin does it. */
async function followStatus(order, fields, data) {
  const next = nextOrderStatus(order.status, fields.phase);
  if (!next) return '';
  const previousStatus = order.status;
  const placed = order.createdAt?.getTime() || 0;
  const sane = (date) => (date && date.getTime() >= placed ? date : new Date());
  const set = { status: next };
  if (!order.shipping.shippedAt) set['shipping.shippedAt'] = sane(parsePkTime(data.orderPickupDate));
  if (next === 'delivered' && !order.shipping.deliveredAt) {
    set['shipping.deliveredAt'] = sane(lastTime(fields.events, '0005') || parsePkTime(data.orderDeliveryDate));
  }
  // Only while the order is still as we read it: if the admin changed it meanwhile, theirs wins.
  const moved = await MallOrder.findOneAndUpdate(
    { _id: order._id, status: previousStatus, 'shipping.trackingNumber': order.shipping.trackingNumber },
    { $set: set },
    { new: true }
  );
  if (!moved) return '';
  try {
    if (next === 'returned') {
      await refundOrderCredits(moved);
      await moved.save();
    }
    await syncLoyaltyForOrder(moved, previousStatus);
  } catch (error) {
    console.error('[postex] could not update rewards for', moved.orderNumber, error.message);
  }
  bumpOrdersRevision().catch(() => {});
  console.log(`[postex] ${moved.orderNumber}: ${previousStatus} -> ${next}`);
  return next;
}

/**
 * Ask PostEx about one parcel if nobody did in the last `maxAgeMs`. Several servers, admins and shoppers
 * can call this together: only one of them reaches PostEx. Returns true when fresh news was saved.
 */
export async function refreshParcel(order, { maxAgeMs = 0, timeoutMs = 15000 } = {}) {
  if (!postexConfigured()) return false;
  const trackingNumber = order.shipping?.trackingNumber;
  if (!isPostex(order.shipping?.courier) || !trackingNumber) return false;
  const same = { _id: order._id, 'shipping.trackingNumber': trackingNumber };
  const claimed = await MallOrder.updateOne(
    {
      ...same,
      ...(maxAgeMs
        ? { $or: [{ 'shipping.postex.checkedAt': { $exists: false } }, { 'shipping.postex.checkedAt': null }, { 'shipping.postex.checkedAt': { $lt: new Date(Date.now() - maxAgeMs) } }] }
        : {}),
    },
    { $set: { 'shipping.postex.checkedAt': new Date() } }
  );
  if (!claimed.matchedCount) return false;

  let data;
  try {
    data = await postexApi.track(trackingNumber, timeoutMs);
    if (!clean(data.transactionStatus, 60)) throw new PostexError('uncertain', 'PostEx sent no status for this parcel.');
  } catch (error) {
    const text = error.kind === 'notfound' ? UNKNOWN_NUMBER : error.message;
    await MallOrder.updateOne(same, { $set: { 'shipping.postex.error': clean(text, 200) } });
    throw error;
  }

  const fields = readTracking(order, data);
  const set = {};
  for (const [key, value] of Object.entries(fields)) if (value !== undefined) set[`shipping.postex.${key}`] = value;
  await MallOrder.updateOne(same, { $set: set, $unset: { 'shipping.postex.error': 1 } });
  await followStatus(order, { ...fields, events: fields.events || order.shipping.postex?.events }, data);
  return true;
}

/** For the shopper's order page: fresh when PostEx is quick, otherwise what we already know. Never fails. */
export async function refreshForShopper(order) {
  const phase = order.shipping?.postex?.phase;
  if (!postexConfigured() || !isPostex(order.shipping?.courier) || !order.shipping?.trackingNumber) return order;
  if (CLOSED_PHASES.includes(phase) || ['cancelled', 'returned'].includes(order.status)) return order;
  try {
    const fresh = await refreshParcel(order, { maxAgeMs: 10 * MINUTE, timeoutMs: 5000 });
    return fresh ? (await MallOrder.findById(order._id)) || order : order;
  } catch {
    return order;
  }
}

const openParcels = () => ({
  'shipping.courier': POSTEX_NAME,
  'shipping.trackingNumber': { $nin: [null, ''] },
  'shipping.postex.phase': { $nin: CLOSED_PHASES },
  // Finished by hand with an old or mistyped number: PostEx said once that it has no such parcel, so stop asking.
  $nor: [{ status: { $in: ['delivered', 'returned', 'cancelled'] }, 'shipping.postex.error': UNKNOWN_NUMBER, 'shipping.postex.phase': { $exists: false } }],
  createdAt: { $gte: new Date(Date.now() - FOLLOW_DAYS * DAY) },
});

/** PostEx's payment information for finished parcels. Shown to the admin only; Finance entries stay manual. */
async function refreshPayment(order) {
  const trackingNumber = order.shipping.trackingNumber;
  const data = await postexApi.paymentStatus(trackingNumber);
  await MallOrder.updateOne(
    { _id: order._id, 'shipping.trackingNumber': trackingNumber },
    {
      $set: {
        'shipping.postex.payment': {
          settled: data.settle === true || String(data.settle).toLowerCase() === 'true',
          settlementDate: clean(data.settlementDate, 30),
          upfrontDate: clean(data.upfrontPaymentDate, 30),
          upfrontReceipt: clean(data.cprNumber_1, 60),
          reserveDate: clean(data.reservePaymentDate, 30),
          reserveReceipt: clean(data.cprNumber_2, 60),
          checkedAt: new Date(),
        },
      },
    }
  );
}

let running = null;

/** Check every open parcel. Called by the timer and by "Check all now". */
export function syncAll({ maxAgeMs = 12 * MINUTE } = {}) {
  if (!running) running = runSync(maxAgeMs).finally(() => (running = null));
  return running;
}

async function runSync(maxAgeMs) {
  const result = { checked: 0, failed: 0, error: '' };
  if (!postexConfigured()) return result;
  const parcels = await MallOrder.find(openParcels()).sort({ 'shipping.postex.checkedAt': 1 }).limit(200);
  let stop = false;
  const each = async (rows, work) => {
    const queue = [...rows];
    await Promise.all(
      Array.from({ length: 3 }, async () => {
        while (queue.length && !stop) {
          const order = queue.shift();
          try {
            if (await work(order)) result.checked += 1;
          } catch (error) {
            // A finished order with a number PostEx never had is not a failure the admin can act on.
            if (error.kind === 'notfound' && ['delivered', 'returned', 'cancelled'].includes(order.status)) continue;
            result.failed += 1;
            result.error = error.kind === 'notfound' ? `${order.orderNumber}: ${UNKNOWN_NUMBER}` : error.kind ? error.message : 'Some parcels could not be updated.';
            if (!error.kind) console.error('[postex] sync', error.message);
            if (error.kind === 'setup') stop = true;
          }
        }
      })
    );
  };
  await each(parcels, (order) => refreshParcel(order, { maxAgeMs }));

  const unpaid = await MallOrder.find({
    'shipping.courier': POSTEX_NAME,
    'shipping.trackingNumber': { $nin: [null, ''] },
    'shipping.postex.phase': { $in: ['delivered', 'returned'] },
    'shipping.postex.payment.settled': { $ne: true },
    createdAt: { $gte: new Date(Date.now() - FOLLOW_DAYS * DAY) },
    $or: [{ 'shipping.postex.payment.checkedAt': { $exists: false } }, { 'shipping.postex.payment.checkedAt': { $lt: new Date(Date.now() - 12 * 60 * MINUTE) } }],
  })
    .sort({ 'shipping.postex.payment.checkedAt': 1 })
    .limit(40);
  await each(unpaid, async (order) => {
    await refreshPayment(order);
    return false;
  });
  return result;
}

/** Admin pressed "Update now" on one order. */
export async function refreshNow(id) {
  const order = await findOrder(id);
  requireParcel(order);
  await refreshParcel(order);
  const fresh = await findOrder(id);
  if (['delivered', 'returned'].includes(fresh.shipping.postex?.phase) && !fresh.shipping.postex.payment?.settled) {
    await refreshPayment(fresh).catch(() => {});
    return findOrder(id);
  }
  return fresh;
}

/** PostEx has no webhooks, so we ask. Does nothing until a token is set. */
export function startPostexSync() {
  if (!postexConfigured()) {
    console.log('[postex] off: POSTEX_API_TOKEN is not set');
    return;
  }
  const run = () =>
    syncAll().then(
      (result) => result.failed && console.warn(`[postex] ${result.failed} parcel(s) not updated: ${result.error}`),
      (error) => console.error('[postex] sync', error.message)
    );
  setTimeout(run, 20 * 1000).unref();
  setInterval(run, 15 * MINUTE).unref();
}

/* ---------- advice, papers, admin list ---------- */

export async function sendAdvice(id, action, remarks) {
  const order = await findOrder(id);
  const trackingNumber = requireParcel(order);
  if (!['attempted', 'review'].includes(order.shipping.postex?.phase)) {
    throw new HttpError(400, 'Advice can be sent only after PostEx tried to deliver.');
  }
  await postexApi.saveAdvice(trackingNumber, action === 'return' ? 1 : 2, clean(remarks, 200));
}

export async function listAdvice(id) {
  const rows = await postexApi.advice(requireParcel(await findOrder(id)));
  return rows.map((row) => ({ remarks: clean(row.remarks, 300), date: clean(row.remarksDate, 30), by: clean(row.username || row.Username, 60) })).filter((row) => row.remarks);
}

async function parcelsByIds(ids) {
  const orders = await MallOrder.find({ _id: { $in: ids } });
  if (orders.length !== new Set(ids.map(String)).size) throw new HttpError(400, 'Some orders were not found. Refresh the page.');
  return orders.map(requireParcel);
}

export async function labelsPdf(ids) {
  if (ids.length > 10) throw new HttpError(400, 'PostEx prints at most 10 labels at a time.');
  return postexApi.labels(await parcelsByIds(ids));
}

export async function loadSheetPdf(ids) {
  const [numbers, settings] = [await parcelsByIds(ids), await loadPostexSettings()];
  return postexApi.loadSheet(numbers, settings.pickupAddress);
}

/** Something the admin should look at, or ''. */
export function parcelProblem(order) {
  const { shipping = {}, status } = order;
  const postex = shipping.postex;
  // A finished order that PostEx cannot be asked about (an old or mistyped number) needs nothing from the admin.
  const lookupError = ['delivered', 'returned', 'cancelled'].includes(status) ? '' : postex?.error || '';
  if (postex?.uncertainSince && !shipping.trackingNumber) {
    return status === 'cancelled'
      ? 'A PostEx booking got no answer. Check the PostEx portal for this order number.'
      : 'The last booking got no answer. Press Book again: we check with PostEx first.';
  }
  if (!isPostex(shipping.courier) || !shipping.trackingNumber || !postex || postex.trackingNumber !== shipping.trackingNumber) {
    return isPostex(shipping.courier) && shipping.trackingNumber ? lookupError : '';
  }
  const { phase } = postex;
  const open = WAITING_PHASES.includes(phase) || MOVING_PHASES.includes(phase);
  if (status === 'cancelled' && open) {
    return WAITING_PHASES.includes(phase)
      ? 'You cancelled this order but PostEx will still collect it. Cancel the booking.'
      : 'You cancelled this order but PostEx still has the parcel.';
  }
  if (status === 'delivered' && ['returning', 'returned'].includes(phase)) return 'Marked delivered here, but PostEx says it is coming back.';
  if (status === 'returned' && phase === 'delivered') return 'Marked returned here, but PostEx says it was delivered.';
  if (['unassigned', 'expired'].includes(phase) && ['new', 'confirmed', 'packed', 'shipped'].includes(status)) {
    return 'PostEx closed this booking. Remove it to book again.';
  }
  const expected = postex.booked && postex.codAmount != null ? postex.codAmount : cashToCollect(order);
  const paidOut = Boolean(order.settlement?.batch);
  if (open && !paidOut && ['new', 'confirmed', 'packed', 'shipped'].includes(status) && postex.invoicePayment != null) {
    const should = cashToCollect(order);
    if (Math.round(postex.invoicePayment) !== Math.round(expected) || Math.round(postex.invoicePayment) !== should) {
      return `The rider will collect Rs ${Math.round(postex.invoicePayment)}, but this order has Rs ${should} left to pay.`;
    }
  }
  if (phase === 'attempted') return 'The rider could not deliver. Tell PostEx to try again or return it.';
  if (phase === 'review') return 'PostEx is reviewing this delivery. Call the customer and send advice.';
  return lookupError;
}

/** What the admin screens show about the parcel. */
export function presentParcel(order) {
  const { shipping = {} } = order;
  const postex = shipping.postex || {};
  const live = isPostex(shipping.courier) && Boolean(shipping.trackingNumber);
  const known = live && postex.trackingNumber === shipping.trackingNumber;
  return {
    live,
    booked: known && Boolean(postex.booked),
    phase: known ? postex.phase || '' : '',
    label: known ? adminLabel(postex.phase, postex.status) : '',
    events: known ? (postex.events || []).map(({ code, message, at }) => ({ code, message, at: at || null })) : [],
    city: known ? postex.city || '' : '',
    weight: known ? postex.weight ?? null : null,
    cash: known ? postex.invoicePayment ?? postex.codAmount ?? null : null,
    fee: known ? postex.fee ?? null : null,
    tax: known ? postex.tax ?? null : null,
    payment: known && postex.payment?.checkedAt ? postex.payment : null,
    syncedAt: known ? postex.syncedAt || null : null,
    problem: parcelProblem(order),
    canCancel: live && !MOVING_PHASES.includes(postex.phase) && !['delivered', 'returned'].includes(postex.phase),
    canAdvise: known && ['attempted', 'review'].includes(postex.phase),
  };
}

/** Parcels for the PostEx screen: open ones, plus anything that needs a look. */
export async function parcelList() {
  const recent = { createdAt: { $gte: new Date(Date.now() - FOLLOW_DAYS * DAY) } };
  const orders = await MallOrder.find({
    $or: [
      openParcels(),
      { ...recent, 'shipping.courier': POSTEX_NAME, 'shipping.trackingNumber': { $nin: [null, ''] }, 'shipping.postex.phase': { $in: ['unassigned', 'expired', 'returned', 'delivered'] } },
      { ...recent, 'shipping.postex.uncertainSince': { $ne: null } },
    ],
  })
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();
  return orders
    .map((order) => ({
      id: String(order._id),
      orderNumber: order.orderNumber,
      status: order.status,
      name: order.customer?.name || '',
      phone: order.customer?.phone || '',
      city: order.shipping?.postex?.city || order.customer?.city || '',
      trackingNumber: order.shipping?.trackingNumber || '',
      createdAt: order.createdAt,
      parcel: presentParcel(order),
    }))
    .filter((row) => row.parcel.problem || (!CLOSED_PHASES.includes(row.parcel.phase) && !(['delivered', 'returned', 'cancelled'].includes(row.status) && !row.parcel.phase)));
}
