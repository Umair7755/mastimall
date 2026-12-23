import mongoose from 'mongoose';
import { MallSetting } from '../models/Setting.js';
import { RewardEntry } from '../models/RewardEntry.js';
import { GameRun } from '../models/GameRun.js';
import { RewardMonth } from '../models/RewardMonth.js';
import { MallCustomer } from '../models/MallCustomer.js';
import { HttpError } from '../../utils/httpError.js';

/**
 * Play & Earn rules (agreed with the store owner):
 * - only signed-in customers earn; Rs 10 per stage cleared; each stage pays once per day;
 * - at most Rs 30 a day, and Rs 200 a month (Pakistan calendar month), counted per phone number,
 *   so a second account on the same phone shares the same Rs 200;
 * - credits can pay up to 10% of the products subtotal, on orders of Rs 1,000 or more;
 * - each credit expires 60 days after it was earned.
 * Admins can change the numbers later through the "rewards" setting.
 */
export const DEFAULT_REWARDS = {
  enabled: true,
  perStage: 10,
  dailyCap: 30,
  monthlyCap: 200,
  maxPercent: 10,
  minOrder: 1000,
  expiryDays: 60,
};

/**
 * Stages per game. `target` = hits needed to clear the stage; `minSeconds` = the fastest a real player can
 * clear it. The storefront games use the same numbers (frontend/src/components/games/rules.js).
 */
/** Hits (coins in Masti Run) to clear each stage: MUST match the games' core/levels.js (website and app). */
const TARGETS = { run: [26, 32, 34, 40, 42], plane: [24, 30, 36, 42, 50] };

export const GAME_RULES = {
  run: { stages: 5, target: (stage) => TARGETS.run[stage - 1], minSeconds: (stage) => 10 + stage },
  plane: { stages: 5, target: (stage) => TARGETS.plane[stage - 1], minSeconds: (stage) => 10 + stage },
};

const MAX_RUN_MS = 30 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function whole(value, fallback, min = 0) {
  const number = Math.round(Number(value));
  return Number.isFinite(number) && number >= min ? number : fallback;
}

export async function loadRewardSettings() {
  const doc = await MallSetting.findOne({ key: 'rewards' }).lean();
  const raw = doc?.value || {};
  return {
    enabled: raw.enabled ?? DEFAULT_REWARDS.enabled,
    perStage: whole(raw.perStage, DEFAULT_REWARDS.perStage, 1),
    dailyCap: whole(raw.dailyCap, DEFAULT_REWARDS.dailyCap, 1),
    monthlyCap: whole(raw.monthlyCap, DEFAULT_REWARDS.monthlyCap, 1),
    maxPercent: Math.min(100, whole(raw.maxPercent, DEFAULT_REWARDS.maxPercent, 0)),
    minOrder: whole(raw.minOrder, DEFAULT_REWARDS.minOrder, 0),
    expiryDays: whole(raw.expiryDays, DEFAULT_REWARDS.expiryDays, 1),
  };
}

/** Today's date in Pakistan, so "once a day" resets at midnight PKT. */
export function pakistanDay(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(date);
}

/** "YYYY-MM" in Pakistan: the monthly limit starts again on the 1st at midnight PKT. */
export function pakistanMonth(date = new Date()) {
  return pakistanDay(date).slice(0, 7);
}

function oid(id) {
  return new mongoose.Types.ObjectId(String(id));
}

const SPENDABLE = (customerId, now = new Date()) => ({
  customer: oid(customerId),
  kind: { $in: ['earn', 'refund'] },
  remaining: { $gt: 0 },
  expiresAt: { $gt: now },
});

export async function creditBalance(customerId) {
  const [row] = await RewardEntry.aggregate([
    { $match: SPENDABLE(customerId) },
    { $group: { _id: null, total: { $sum: '$remaining' } } },
  ]);
  return row?.total || 0;
}

async function earnedOn(customerId, day) {
  const [row] = await RewardEntry.aggregate([
    { $match: { customer: oid(customerId), kind: 'earn', day } },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  return row?.total || 0;
}

/** Who the monthly limit belongs to: the phone number, or the account when it has no phone. */
async function monthOwner(customerId) {
  const customer = await MallCustomer.findById(customerId).select('phone').lean();
  const phone = String(customer?.phone || '').replace(/\D/g, '');
  return { phone, owner: phone || `c:${customerId}` };
}

/** Earned this month by this account or any account with the same phone (from the ledger). */
async function earnedThisMonth(customerId, phone, month) {
  const who = phone ? { $or: [{ customer: oid(customerId) }, { phone }] } : { customer: oid(customerId) };
  const [row] = await RewardEntry.aggregate([
    { $match: { ...who, kind: 'earn', day: { $gte: `${month}-01`, $lte: `${month}-31` } } },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  return row?.total || 0;
}

/** The month's counter row, created from the ledger the first time it is needed. */
async function monthCounter(owner, month, customerId, phone) {
  const key = `${owner}:${month}`;
  const existing = await RewardMonth.findOne({ key }).lean();
  if (existing) return existing;
  const earned = await earnedThisMonth(customerId, phone, month);
  try {
    return (await RewardMonth.create({ key, earned })).toObject();
  } catch (error) {
    if (error?.code === 11000) return RewardMonth.findOne({ key }).lean();
    throw error;
  }
}

/** Credits this order may use: up to maxPercent of the products subtotal, only from minOrder up. */
export function usableCredits({ subtotal, balance, settings }) {
  if (!settings.enabled || subtotal < settings.minOrder) return 0;
  return Math.max(0, Math.min(balance, Math.floor((subtotal * settings.maxPercent) / 100)));
}

/** Wallet summary for /play, the account page and checkout. */
export async function rewardSummary(customerId) {
  const settings = await loadRewardSettings();
  const day = pakistanDay();
  const now = new Date();
  const soon = new Date(now.getTime() + 7 * DAY_MS);
  const { phone, owner } = await monthOwner(customerId);
  const month = pakistanMonth(now);
  const [balance, todayEarned, cleared, history, expiring, counter] = await Promise.all([
    creditBalance(customerId),
    earnedOn(customerId, day),
    RewardEntry.find({ customer: customerId, kind: 'earn', day }).select('game stage').lean(),
    RewardEntry.find({ customer: customerId }).sort({ createdAt: -1 }).limit(20).lean(),
    RewardEntry.aggregate([
      { $match: { ...SPENDABLE(customerId, now), expiresAt: { $gt: now, $lte: soon } } },
      { $group: { _id: null, total: { $sum: '$remaining' } } },
    ]),
    RewardMonth.findOne({ key: `${owner}:${month}` }).lean(),
  ]);
  const monthEarned = counter ? counter.earned : await earnedThisMonth(customerId, phone, month);
  const leftMonth = Math.max(0, settings.monthlyCap - monthEarned);
  return {
    settings,
    balance,
    todayEarned,
    monthEarned,
    leftMonth,
    leftToday: Math.min(leftMonth, Math.max(0, settings.dailyCap - todayEarned)),
    clearedToday: cleared.map((row) => ({ game: row.game, stage: row.stage })),
    expiringSoon: expiring[0]?.total || 0,
    history: history.map((row) => ({
      id: String(row._id),
      kind: row.kind,
      amount: row.amount,
      game: row.game,
      stage: row.stage,
      orderNumber: row.orderNumber || '',
      expiresAt: row.expiresAt,
      createdAt: row.createdAt,
    })),
  };
}

export function assertGame(game, stage) {
  const rules = GAME_RULES[game];
  const number = Number(stage);
  if (!rules || !Number.isInteger(number) || number < 1 || number > rules.stages) {
    throw new HttpError(400, 'Unknown game or stage.');
  }
  return { rules, stage: number };
}

export async function startRun(customerId, game, stage) {
  const checked = assertGame(game, stage);
  const run = await GameRun.create({ customer: customerId, game, stage: checked.stage });
  return { runId: String(run._id), target: checked.rules.target(checked.stage) };
}

/**
 * Finish a run and pay the stage reward if every rule allows it.
 * Returns { awarded, reason, balance, todayEarned, dailyCap }.
 */
export async function finishRun(customerId, { runId, hits }) {
  if (!mongoose.isValidObjectId(runId)) throw new HttpError(400, 'This game round has expired. Play the stage again.');
  const now = new Date();
  // Atomic: a run can be finished only once.
  const run = await GameRun.findOneAndUpdate(
    { _id: runId, customer: customerId, finishedAt: null },
    { $set: { finishedAt: now } },
    { new: true }
  );
  if (!run) throw new HttpError(400, 'This game round has expired. Play the stage again.');
  const { rules } = assertGame(run.game, run.stage);
  const elapsed = now.getTime() - run.startedAt.getTime();
  if (elapsed > MAX_RUN_MS) throw new HttpError(400, 'This game round took too long. Play the stage again.');
  if (elapsed < rules.minSeconds(run.stage) * 1000 || Number(hits) < rules.target(run.stage)) {
    throw new HttpError(400, 'That round did not count. Play the stage again.');
  }

  const settings = await loadRewardSettings();
  const day = pakistanDay(now);
  const month = pakistanMonth(now);
  const todayEarned = await earnedOn(customerId, day);
  const { phone, owner } = await monthOwner(customerId);
  const counter = await monthCounter(owner, month, customerId, phone);
  const base = { dailyCap: settings.dailyCap, monthlyCap: settings.monthlyCap, perStage: settings.perStage };
  const reply = async (awarded, reason, today = todayEarned, monthEarned = counter.earned) => ({
    ...base,
    awarded,
    reason,
    balance: await creditBalance(customerId),
    todayEarned: today,
    monthEarned,
  });

  if (!settings.enabled) return reply(0, 'off');
  const monthRoom = settings.monthlyCap - counter.earned;
  if (monthRoom <= 0) return reply(0, 'month');
  const dayRoom = settings.dailyCap - todayEarned;
  if (dayRoom <= 0) return reply(0, 'cap');
  if (await RewardEntry.exists({ customer: customerId, kind: 'earn', game: run.game, stage: run.stage, day })) {
    return reply(0, 'already');
  }

  const amount = Math.min(settings.perStage, dayRoom, monthRoom);
  // Atomic: raise the month's total only if it stays within the limit.
  const raised = await RewardMonth.findOneAndUpdate(
    { key: `${owner}:${month}`, earned: { $lte: settings.monthlyCap - amount } },
    { $inc: { earned: amount } },
    { new: true }
  );
  if (!raised) return reply(0, 'month');
  try {
    await RewardEntry.create({
      customer: customerId,
      kind: 'earn',
      amount,
      remaining: amount,
      expiresAt: new Date(now.getTime() + settings.expiryDays * DAY_MS),
      game: run.game,
      stage: run.stage,
      day,
      phone,
    });
  } catch (error) {
    await RewardMonth.updateOne({ key: `${owner}:${month}` }, { $inc: { earned: -amount } });
    if (error?.code === 11000) return reply(0, 'already', todayEarned, raised.earned - amount);
    throw error;
  }
  return reply(amount, 'earned', todayEarned + amount, raised.earned);
}

/**
 * Take `amount` from the customer's credits, oldest expiry first. Each row is updated atomically, so two
 * orders at once cannot spend the same rupee. Throws (after putting back what it took) if there is not enough.
 */
export async function spendCredits(customerId, amount) {
  let left = Math.round(amount);
  const taken = [];
  try {
    while (left > 0) {
      const row = await RewardEntry.findOne(SPENDABLE(customerId)).sort({ expiresAt: 1, createdAt: 1 }).lean();
      if (!row) throw new HttpError(409, 'Your game credits changed. Refresh checkout and try again.');
      const take = Math.min(left, row.remaining);
      const updated = await RewardEntry.findOneAndUpdate(
        { _id: row._id, remaining: { $gte: take } },
        { $inc: { remaining: -take } }
      );
      if (!updated) continue; // someone else spent it first; look again
      taken.push({ entry: row._id, amount: take });
      left -= take;
    }
  } catch (error) {
    await putBack(taken);
    throw error;
  }
  const spend = await RewardEntry.create({
    customer: customerId,
    kind: 'spend',
    amount: -Math.round(amount),
    allocations: taken,
  });
  return spend;
}

async function putBack(allocations) {
  await Promise.all(
    allocations.map((part) => RewardEntry.updateOne({ _id: part.entry }, { $inc: { remaining: part.amount } }))
  );
}

/** Undo a spend whose order could not be saved. */
export async function cancelSpend(spend) {
  if (!spend) return;
  await putBack(spend.allocations || []);
  await RewardEntry.deleteOne({ _id: spend._id });
}

/** Order cancelled or returned: give its credits back once, as fresh credits that expire later. */
export async function refundOrderCredits(order) {
  const used = order?.payment?.creditsUsed || 0;
  if (!used || !order.user || order.payment.creditsRefunded) return 0;
  const settings = await loadRewardSettings();
  await RewardEntry.create({
    customer: order.user,
    kind: 'refund',
    amount: used,
    remaining: used,
    expiresAt: new Date(Date.now() + settings.expiryDays * DAY_MS),
    order: order._id,
    orderNumber: order.orderNumber,
  });
  order.payment.creditsRefunded = true;
  return used;
}
