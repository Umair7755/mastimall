import { MallLoyaltyReward } from '../models/MallLoyaltyReward.js';

/**
 * Returning-customer reward: every delivered order earns 10% off the next order.
 * - Taken off full-price products only (items already on sale are left out).
 * - At most Rs 500, used within 30 days of delivery.
 * - Not added to the advance-payment discount: the customer gets whichever is bigger, and the reward
 *   stays for a later order when the advance discount wins.
 */
export const LOYALTY = { percent: 10, maxAmount: 500, days: 30 };

const DAY_MS = 24 * 60 * 60 * 1000;

/** True when the product is selling below its normal price right now. */
export function isOnSale(product) {
  return product.salePrice > 0 && product.salePrice < product.price;
}

/** Rupees the reward takes off these lines ({ unitPrice, qty, onSale }). */
export function loyaltyAmountFor(lines, reward) {
  if (!reward) return 0;
  const fullPrice = lines.reduce((sum, line) => (line.onSale ? sum : sum + line.unitPrice * line.qty), 0);
  return Math.min(reward.maxAmount, Math.round((fullPrice * reward.percent) / 100));
}

/** The reward this phone can use now (the one that runs out first), or null. */
export async function findUsableReward(phone) {
  if (!phone) return null;
  return MallLoyaltyReward.findOne({ phone, status: 'available', expiresAt: { $gt: new Date() } })
    .sort({ expiresAt: 1 })
    .lean();
}

/** What checkout shows about the reward. */
export function presentLoyalty(reward, { amount, applied }) {
  if (!reward) return null;
  return {
    percent: reward.percent,
    maxAmount: reward.maxAmount,
    expiresAt: reward.expiresAt,
    amount,
    applied,
  };
}

/** Claim the reward for an order being placed. Returns false if someone else used it first. */
export async function reserveReward(rewardId, order, amount) {
  const result = await MallLoyaltyReward.updateOne(
    { _id: rewardId, status: 'available', expiresAt: { $gt: new Date() } },
    {
      $set: {
        status: 'reserved',
        usedOn: { order: order._id, orderNumber: order.orderNumber, amount, total: order.total, at: new Date() },
      },
    }
  );
  return result.modifiedCount === 1;
}

/** Give a claimed reward back, e.g. when creating the order failed. */
export async function releaseReward(rewardId) {
  if (!rewardId) return;
  await MallLoyaltyReward.updateOne(
    { _id: rewardId, status: { $in: ['reserved', 'used'] } },
    { $set: { status: 'available' }, $unset: { usedOn: 1 } }
  );
}

/**
 * Keep rewards in step with an order's status (called after the admin changes it).
 * - delivered: the reward it used is spent, and it earns a new one.
 * - cancelled / returned: the reward it used comes back; the one it earned is void if not used yet.
 * - moved back from delivered by mistake: the reward it earned is void if not used yet.
 */
export async function syncLoyaltyForOrder(order, previousStatus) {
  const status = order.status;
  if (status === previousStatus) return;

  if (status === 'delivered') {
    await MallLoyaltyReward.updateOne(
      { 'usedOn.order': order._id, status: 'reserved' },
      { $set: { status: 'used' } }
    );
    const phone = order.customer?.phone;
    if (!phone) return;
    const deliveredAt = order.shipping?.deliveredAt || new Date();
    try {
      await MallLoyaltyReward.create({
        phone,
        user: order.user || null,
        customerName: order.customer?.name || '',
        percent: LOYALTY.percent,
        maxAmount: LOYALTY.maxAmount,
        expiresAt: new Date(deliveredAt.getTime() + LOYALTY.days * DAY_MS),
        earnedFrom: { order: order._id, orderNumber: order.orderNumber, total: order.total },
      });
    } catch (error) {
      // Delivered → shipped → delivered again: it already has its reward; bring it back if it was voided.
      if (error?.code !== 11000) throw error;
      await MallLoyaltyReward.updateOne({ 'earnedFrom.order': order._id, status: 'void' }, { $set: { status: 'available' } });
    }
    return;
  }

  if (status === 'cancelled' || status === 'returned') {
    const used = await MallLoyaltyReward.findOne({ 'usedOn.order': order._id, status: { $in: ['reserved', 'used'] } })
      .select('_id')
      .lean();
    if (used) await releaseReward(used._id);
  }

  if (previousStatus === 'delivered' || status === 'cancelled' || status === 'returned') {
    await MallLoyaltyReward.updateOne({ 'earnedFrom.order': order._id, status: 'available' }, { $set: { status: 'void' } });
  }
}

/** For the order page: the reward this delivered order earned, while it can still be used. */
export async function rewardEarnedBy(orderId) {
  const reward = await MallLoyaltyReward.findOne({
    'earnedFrom.order': orderId,
    status: 'available',
    expiresAt: { $gt: new Date() },
  }).lean();
  return reward ? { percent: reward.percent, maxAmount: reward.maxAmount, expiresAt: reward.expiresAt } : null;
}

/** Admin → Rewards: totals and the latest rewards. */
export async function loyaltyReport({ limit = 100 } = {}) {
  const now = new Date();
  const [counts, spent, rows] = await Promise.all([
    MallLoyaltyReward.aggregate([
      {
        $group: {
          _id: null,
          issued: { $sum: { $cond: [{ $ne: ['$status', 'void'] }, 1, 0] } },
          used: { $sum: { $cond: [{ $eq: ['$status', 'used'] }, 1, 0] } },
          inUse: { $sum: { $cond: [{ $eq: ['$status', 'reserved'] }, 1, 0] } },
          waiting: {
            $sum: { $cond: [{ $and: [{ $eq: ['$status', 'available'] }, { $gt: ['$expiresAt', now] }] }, 1, 0] },
          },
          expired: {
            $sum: { $cond: [{ $and: [{ $eq: ['$status', 'available'] }, { $lte: ['$expiresAt', now] }] }, 1, 0] },
          },
        },
      },
    ]),
    MallLoyaltyReward.aggregate([
      { $match: { status: 'used' } },
      { $group: { _id: null, discount: { $sum: '$usedOn.amount' }, sales: { $sum: '$usedOn.total' } } },
    ]),
    MallLoyaltyReward.find().sort({ updatedAt: -1 }).limit(limit).lean(),
  ]);
  const c = counts[0] || {};
  const s = spent[0] || {};
  return {
    rules: LOYALTY,
    totals: {
      issued: c.issued || 0,
      used: c.used || 0,
      inUse: c.inUse || 0,
      waiting: c.waiting || 0,
      expired: c.expired || 0,
      discountGiven: s.discount || 0,
      repeatSales: s.sales || 0,
    },
    rewards: rows.map((row) => ({
      id: String(row._id),
      phone: row.phone,
      name: row.customerName || '',
      status: row.status === 'available' && row.expiresAt <= now ? 'expired' : row.status,
      expiresAt: row.expiresAt,
      createdAt: row.createdAt,
      earnedFrom: row.earnedFrom?.orderNumber || '',
      usedOn: row.usedOn?.orderNumber || '',
      amount: row.usedOn?.amount || 0,
    })),
  };
}
