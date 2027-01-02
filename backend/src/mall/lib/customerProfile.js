import { MallVisit } from '../models/MallVisit.js';
import { MallEvent } from '../models/MallEvent.js';
import { MallCart } from '../models/MallCart.js';
import { RewardEntry } from '../models/RewardEntry.js';
import { MallLoyaltyReward } from '../models/MallLoyaltyReward.js';
import { SupportThread } from '../models/SupportThread.js';
import { Product } from '../models/Product.js';
import { GAME_RULES, creditBalance } from './rewards.js';
import { normalizePhone } from './phone.js';

/**
 * Everything Admin → Users → one user shows besides orders: account, visits, recent activity,
 * game credits, returning-customer rewards, wishlist, carts and support chats.
 * Read only: nothing here changes the customer or anything linked to them.
 */

const GAME_NAMES = { run: 'Masti Run', plane: 'Paper Plane', tank: 'Tank Blast' };

function phoneKeys(phone) {
  const local = normalizePhone(phone);
  if (!local) return [];
  const keys = new Set([local, String(phone).trim()]);
  if (/^03\d{9}$/.test(local)) {
    keys.add(`92${local.slice(1)}`);
    keys.add(`+92${local.slice(1)}`);
  }
  return [...keys].filter(Boolean);
}

export async function customerProfile(customer) {
  const id = customer._id;
  const phones = phoneKeys(customer.phone);
  const now = new Date();

  const [visitRows, visitTotals, events, carts, rewardRows, rewardTotals, balance, loyalty, threads, wishlist] =
    await Promise.all([
      MallVisit.find({ userId: id }).sort({ lastSeenAt: -1, createdAt: -1 }).limit(40).lean(),
      MallVisit.aggregate([
        { $match: { userId: id } },
        {
          $group: {
            _id: null,
            visits: { $sum: 1 },
            pages: { $sum: { $ifNull: ['$pages', 0] } },
            devices: { $addToSet: '$visitorId' },
            first: { $min: '$createdAt' },
            last: { $max: { $ifNull: ['$lastSeenAt', '$createdAt'] } },
          },
        },
      ]),
      MallEvent.find({ userId: id }).sort({ at: -1 }).limit(40).lean(),
      MallCart.find({ user: id }).sort({ lastSeenAt: -1 }).limit(10).lean(),
      RewardEntry.find({ customer: id }).sort({ createdAt: -1 }).limit(40).lean(),
      RewardEntry.aggregate([
        { $match: { customer: id } },
        { $group: { _id: '$kind', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      creditBalance(id),
      MallLoyaltyReward.find(phones.length ? { $or: [{ user: id }, { phone: { $in: phones } }] } : { user: id })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
      phones.length
        ? SupportThread.find({ phone: { $in: phones } }).sort({ lastMessageAt: -1 }).limit(10).lean()
        : [],
      (customer.wishlist || []).length
        ? Product.find({ _id: { $in: customer.wishlist.slice(0, 60) } })
            .select('title slug price salePrice effectivePrice images status stock')
            .lean()
        : [],
    ]);

  const totals = visitTotals[0] || {};
  const byKind = Object.fromEntries(rewardTotals.map((row) => [row._id, row]));
  // Best stage cleared in each game (from paid wins).
  const best = {};
  for (const row of rewardRows) {
    if (row.kind !== 'earn' || !row.game) continue;
    best[row.game] = Math.max(best[row.game] || 0, row.stage || 0);
  }

  return {
    account: {
      source: customer.source || 'signup',
      google: Boolean(customer.googleId),
      emailVerified: customer.emailStatus === 'verified' || Boolean(customer.googleId),
      hasPassword: Boolean(customer.passwordHash),
      addresses: (customer.addresses || []).map((a) => ({ label: a.label || '', city: a.city || '', address: a.address || '' })),
      createdAt: customer.createdAt,
      updatedAt: customer.updatedAt,
    },
    visits: {
      total: totals.visits || 0,
      pages: totals.pages || 0,
      devices: (totals.devices || []).length,
      firstAt: totals.first || null,
      lastAt: totals.last || null,
      items: visitRows.map((v) => ({
        id: String(v._id),
        visitorId: v.visitorId,
        day: v.day,
        at: v.lastSeenAt || v.createdAt,
        startedAt: v.createdAt,
        pages: v.pages || 0,
        device: v.device || '',
        os: v.os || '',
        browser: v.browser || '',
        city: v.city || '',
        region: v.region || '',
        source: v.source || '',
        campaign: v.campaign || '',
        landing: v.landing || v.path || '',
      })),
    },
    activity: events.map((e) => ({
      id: String(e._id),
      type: e.type,
      at: e.at,
      title: e.title || '',
      path: e.path || '',
      query: e.query || '',
      qty: e.qty || 0,
      value: e.value || 0,
    })),
    games: {
      balance,
      earned: byKind.earn?.total || 0,
      wins: byKind.earn?.count || 0,
      spent: Math.abs(byKind.spend?.total || 0),
      refunded: byKind.refund?.total || 0,
      best: Object.entries(GAME_RULES).map(([slug, rules]) => ({
        slug,
        name: GAME_NAMES[slug] || slug,
        stages: rules.stages,
        best: best[slug] || 0,
      })),
      history: rewardRows.map((row) => ({
        id: String(row._id),
        kind: row.kind,
        amount: row.amount,
        remaining: row.remaining || 0,
        game: row.game ? GAME_NAMES[row.game] || row.game : '',
        stage: row.stage || 0,
        orderNumber: row.orderNumber || '',
        expiresAt: row.expiresAt,
        expired: Boolean(row.expiresAt && row.expiresAt <= now && row.remaining > 0),
        createdAt: row.createdAt,
      })),
    },
    loyalty: loyalty.map((row) => ({
      id: String(row._id),
      percent: row.percent,
      maxAmount: row.maxAmount,
      status: row.status === 'available' && row.expiresAt <= now ? 'expired' : row.status,
      expiresAt: row.expiresAt,
      createdAt: row.createdAt,
      earnedFrom: row.earnedFrom?.orderNumber || '',
      usedOn: row.usedOn?.orderNumber || '',
      amount: row.usedOn?.amount || 0,
    })),
    wishlist: wishlist.map((p) => ({
      id: String(p._id),
      title: p.title,
      slug: p.slug,
      price: p.effectivePrice || p.salePrice || p.price || 0,
      image: p.images?.[0]?.url || '',
      live: p.status === 'active',
      stock: p.stock || 0,
    })),
    carts: carts.map((cart) => ({
      id: String(cart._id),
      status: cart.status,
      itemCount: cart.itemCount || 0,
      items: (cart.items || []).slice(0, 6).map((item) => ({ title: item.title, qty: item.qty, image: item.image || '' })),
      checkoutAt: cart.checkoutAt || null,
      lastSeenAt: cart.lastSeenAt || cart.updatedAt,
    })),
    support: threads.map((t) => ({
      id: String(t._id),
      status: t.status,
      lastPreview: t.lastPreview || '',
      lastMessageAt: t.lastMessageAt,
      unreadAdmin: t.unreadAdmin || 0,
    })),
  };
}
