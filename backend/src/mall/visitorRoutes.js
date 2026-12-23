import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { requireMallAdmin } from './middleware/mallAuth.js';
import { MallVisit } from './models/MallVisit.js';
import { MallEvent } from './models/MallEvent.js';
import { MallCustomer } from './models/MallCustomer.js';
import { MallCart } from './models/MallCart.js';
import { MallOrder } from './models/MallOrder.js';
import { MallBlocklist } from './models/MallBlocklist.js';
import { BLACKLIST_MESSAGE, deactivateBlocks, normalizeEmail, upsertBlock } from './lib/blocklist.js';
import { normalizePhone } from './lib/phone.js';
import { karachiDayKey } from './lib/analyticsDay.js';
import { googleClientId } from './lib/googleAuth.js';

const router = Router();

/** Public: the Google client id the store's sign-in box needs (it is not a secret). */
router.get('/auth/google/config', (_req, res) => {
  res.set('Cache-Control', 'public, max-age=300');
  res.json({ clientId: googleClientId() });
});

router.use('/admin/visitors', requireMallAdmin, (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const LIVE_MS = 5 * 60 * 1000;
const STEP_TYPES = { product: ['product'], cart: ['add_cart'], checkout: ['checkout', 'checkout_phone'], order: ['order'] };

function readRange(query) {
  const today = karachiDayKey();
  const from = DAY.test(query.from || '') ? query.from : today;
  const to = DAY.test(query.to || '') ? query.to : today;
  return from <= to ? { from, to } : { from: to, to: from };
}

function shortId(visitorId) {
  return String(visitorId).slice(-5).toUpperCase();
}

/** Visitors in the range that did each kind of thing. */
async function visitorsWhoDid(range) {
  const match = { day: { $gte: range.from, $lte: range.to } };
  const entries = await Promise.all(
    Object.entries(STEP_TYPES).map(async ([key, types]) => [key, new Set(await MallEvent.distinct('visitorId', { ...match, type: { $in: types } }))])
  );
  return Object.fromEntries(entries);
}

function countBy(rows, field, sets) {
  const map = new Map();
  for (const row of rows) {
    const key = row[field] || 'Unknown';
    const item = map.get(key) || { name: key, visitors: 0, carts: 0, orders: 0 };
    item.visitors += 1;
    if (sets.cart.has(row.visitorId)) item.carts += 1;
    if (sets.order.has(row.visitorId)) item.orders += 1;
    map.set(key, item);
  }
  return [...map.values()].sort((a, b) => b.visitors - a.visitors);
}

/** One row per visitor across the range (a visitor can have one visit row per day). */
async function visitorRows(range) {
  const visits = await MallVisit.find({ day: { $gte: range.from, $lte: range.to } })
    .select('visitorId day userId guestId source device os browser city pages lastSeenAt createdAt path')
    .sort({ day: 1 })
    .lean();
  const byVisitor = new Map();
  for (const v of visits) {
    const row = byVisitor.get(v.visitorId);
    if (!row) {
      byVisitor.set(v.visitorId, { ...v, days: 1, firstAt: v.createdAt, lastSeenAt: v.lastSeenAt || v.createdAt });
      continue;
    }
    row.days += 1;
    row.pages += v.pages || 0;
    const seen = v.lastSeenAt || v.createdAt;
    if (seen > row.lastSeenAt) {
      row.lastSeenAt = seen;
      row.path = v.path;
    }
    for (const key of ['userId', 'guestId', 'source', 'device', 'os', 'browser', 'city']) if (!row[key] && v[key]) row[key] = v[key];
  }
  return [...byVisitor.values()];
}

/** Names and phones: the signed-in account, else what they typed at checkout. */
async function whoAre(rows) {
  const userIds = [...new Set(rows.map((r) => r.userId).filter(Boolean).map(String))];
  const guestIds = [...new Set(rows.map((r) => r.guestId).filter(Boolean))];
  const [users, carts] = await Promise.all([
    userIds.length ? MallCustomer.find({ _id: { $in: userIds } }).select('name phone email avatar').lean() : [],
    guestIds.length
      ? MallCart.find({ guestId: { $in: guestIds } }).select('guestId contact itemCount status items lastSeenAt').sort({ lastSeenAt: -1 }).lean()
      : [],
  ]);
  const userMap = new Map(users.map((u) => [String(u._id), u]));
  const cartMap = new Map();
  for (const cart of carts) if (!cartMap.has(cart.guestId)) cartMap.set(cart.guestId, cart);
  return { userMap, cartMap };
}

function identity(row, { userMap, cartMap }) {
  const user = row.userId ? userMap.get(String(row.userId)) : null;
  const cart = row.guestId ? cartMap.get(row.guestId) : null;
  const name = user?.name || cart?.contact?.name || '';
  const phone = user?.phone || cart?.contact?.phone || '';
  return {
    name,
    phone,
    email: user?.email || cart?.contact?.email || '',
    avatar: user?.avatar || '',
    signedIn: Boolean(user),
    known: Boolean(name || phone),
    cartItems: cart && cart.status === 'active' ? cart.itemCount || 0 : 0,
  };
}

/** Which of these visitors are blacklisted: by browser, cart cookie, or their (blocked) account. */
async function blockedVisitorIds(rows) {
  if (!rows.length) return new Set();
  const visitorIds = rows.map((r) => r.visitorId);
  const guestIds = rows.map((r) => r.guestId).filter(Boolean);
  const userIds = [...new Set(rows.map((r) => r.userId).filter(Boolean).map(String))];
  const [blocks, blockedUsers] = await Promise.all([
    MallBlocklist.find({
      active: true,
      $or: [
        { visitorId: { $in: visitorIds } },
        { kind: 'guest', value: { $in: [...visitorIds, ...guestIds] } },
        ...(userIds.length ? [{ kind: 'user', value: { $in: userIds } }] : []),
      ],
    })
      .select('kind value visitorId')
      .lean(),
    userIds.length ? MallCustomer.find({ _id: { $in: userIds }, blocked: true }).select('_id').lean() : [],
  ]);
  const hit = new Set();
  for (const b of blocks) {
    if (b.visitorId) hit.add(`v:${b.visitorId}`);
    hit.add(`${b.kind === 'user' ? 'u' : 'g'}:${b.value}`);
  }
  for (const u of blockedUsers) hit.add(`u:${u._id}`);
  return new Set(
    rows
      .filter(
        (r) =>
          hit.has(`v:${r.visitorId}`) ||
          hit.has(`g:${r.visitorId}`) ||
          (r.guestId && hit.has(`g:${r.guestId}`)) ||
          (r.userId && hit.has(`u:${r.userId}`))
      )
      .map((r) => r.visitorId)
  );
}

/** Everything that identifies one visitor: browser id, cart cookies, account, and contact typed at checkout. */
async function visitorSignals(visitorId) {
  const visits = await MallVisit.find({ visitorId }).select('guestId userId').lean();
  if (!visits.length) throw new HttpError(404, 'Visitor not found');
  const guestIds = [...new Set(visits.map((v) => v.guestId).filter(Boolean))];
  const userId = visits.find((v) => v.userId)?.userId || null;
  const [user, carts] = await Promise.all([
    userId ? MallCustomer.findById(userId) : null,
    guestIds.length ? MallCart.find({ guestId: { $in: guestIds } }).select('contact').lean() : [],
  ]);
  const phones = new Set();
  const emails = new Set();
  for (const cart of carts) {
    if (cart.contact?.phone) phones.add(normalizePhone(cart.contact.phone));
    if (cart.contact?.email) emails.add(normalizeEmail(cart.contact.email));
  }
  const contact = carts.find((c) => c.contact?.name || c.contact?.phone)?.contact || {};
  return {
    guestIds,
    user,
    phones: [...phones].filter(Boolean),
    emails: [...emails].filter(Boolean),
    label: user?.name || contact.name || contact.phone || user?.email || `Visitor ${shortId(visitorId)}`,
  };
}

/* ---------- overview: numbers only ---------- */
router.get(
  '/admin/visitors/overview',
  asyncHandler(async (req, res) => {
    const range = readRange(req.query);
    const [rows, sets, liveRows, productViews, productAdds, orders] = await Promise.all([
      visitorRows(range),
      visitorsWhoDid(range),
      MallVisit.find({ lastSeenAt: { $gte: new Date(Date.now() - LIVE_MS) } }).select('visitorId userId guestId path city device lastSeenAt').lean(),
      MallEvent.aggregate([
        { $match: { day: { $gte: range.from, $lte: range.to }, type: 'product', productId: { $ne: null } } },
        { $group: { _id: '$productId', title: { $last: '$title' }, views: { $sum: 1 }, viewers: { $addToSet: '$visitorId' } } },
        { $project: { title: 1, views: 1, viewers: { $size: '$viewers' } } },
        { $sort: { viewers: -1 } },
        { $limit: 12 },
      ]),
      MallEvent.aggregate([
        { $match: { day: { $gte: range.from, $lte: range.to }, type: 'add_cart', productId: { $ne: null } } },
        { $group: { _id: '$productId', title: { $last: '$title' }, adds: { $addToSet: '$visitorId' } } },
        { $project: { title: 1, adds: { $size: '$adds' } } },
      ]),
      MallOrder.aggregate([
        { $match: { createdAt: { $gte: new Date(`${range.from}T00:00:00+05:00`), $lte: new Date(`${range.to}T23:59:59.999+05:00`) }, status: { $ne: 'cancelled' } } },
        { $unwind: '$items' },
        { $group: { _id: '$items.product', bought: { $sum: '$items.qty' } } },
      ]),
    ]);

    const addMap = new Map(productAdds.map((p) => [String(p._id), p]));
    const boughtMap = new Map(orders.map((o) => [String(o._id), o.bought]));
    const products = productViews.map((p) => ({
      id: String(p._id),
      title: p.title,
      viewers: p.viewers,
      views: p.views,
      addedToCart: addMap.get(String(p._id))?.adds || 0,
      bought: boughtMap.get(String(p._id)) || 0,
    }));

    const people = await whoAre([...rows, ...liveRows]);
    const visitors = rows.length;
    const known = rows.filter((r) => identity(r, people).known).length;
    const returning = (await MallVisit.distinct('visitorId', { visitorId: { $in: rows.map((r) => r.visitorId) }, day: { $lt: range.from } })).length;
    res.json({
      range,
      totals: {
        visitors,
        known,
        returning,
        pages: rows.reduce((sum, r) => sum + (r.pages || 0), 0),
        live: liveRows.length,
      },
      funnel: [
        { key: 'visit', label: 'Visited', count: visitors },
        { key: 'product', label: 'Viewed a product', count: sets.product.size },
        { key: 'cart', label: 'Added to cart', count: sets.cart.size },
        { key: 'checkout', label: 'Reached checkout', count: sets.checkout.size },
        { key: 'order', label: 'Ordered', count: sets.order.size },
      ],
      sources: countBy(rows, 'source', sets),
      devices: countBy(rows, 'device', sets),
      cities: countBy(rows, 'city', sets).slice(0, 10),
      products,
      live: liveRows
        .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
        .map((r) => {
          const who = identity(r, people);
          return { visitorId: r.visitorId, label: who.name || `Visitor ${shortId(r.visitorId)}`, path: r.path, city: r.city || '', device: r.device || '', lastSeenAt: r.lastSeenAt };
        }),
    });
  })
);

/* ---------- list of visitors ---------- */
router.get(
  '/admin/visitors/list',
  asyncHandler(async (req, res) => {
    const range = readRange(req.query);
    const filter = String(req.query.filter || '');
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(10, Number(req.query.limit) || 30));
    const [rows, sets] = await Promise.all([visitorRows(range), visitorsWhoDid(range)]);
    const people = await whoAre(rows);
    const allDays = await MallVisit.aggregate([
      { $match: { visitorId: { $in: rows.map((r) => r.visitorId) } } },
      { $group: { _id: '$visitorId', days: { $sum: 1 } } },
    ]);
    const dayMap = new Map(allDays.map((d) => [d._id, d.days]));
    const blocked = await blockedVisitorIds(rows);

    let items = rows.map((r) => {
      const who = identity(r, people);
      return {
        visitorId: r.visitorId,
        label: who.name || `Visitor ${shortId(r.visitorId)}`,
        ...who,
        source: r.source || '',
        device: r.device || '',
        os: r.os || '',
        browser: r.browser || '',
        city: r.city || '',
        pages: r.pages || 0,
        firstAt: r.firstAt,
        lastSeenAt: r.lastSeenAt,
        lastPath: r.path || '',
        totalDays: dayMap.get(r.visitorId) || 1,
        viewedProduct: sets.product.has(r.visitorId),
        addedToCart: sets.cart.has(r.visitorId),
        reachedCheckout: sets.checkout.has(r.visitorId),
        ordered: sets.order.has(r.visitorId),
        live: r.lastSeenAt && Date.now() - new Date(r.lastSeenAt).getTime() < LIVE_MS,
        blocked: blocked.has(r.visitorId),
      };
    });
    if (filter === 'known') items = items.filter((i) => i.known);
    if (filter === 'cart') items = items.filter((i) => i.addedToCart && !i.ordered);
    if (filter === 'ordered') items = items.filter((i) => i.ordered);
    if (filter === 'returning') items = items.filter((i) => i.totalDays > 1);
    if (filter === 'blocked') items = items.filter((i) => i.blocked);
    items.sort((a, b) => new Date(b.lastSeenAt) - new Date(a.lastSeenAt));
    const total = items.length;
    res.json({ range, items: items.slice((page - 1) * limit, page * limit), total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

/* ---------- hot leads: known people who added to cart and did not order ---------- */
router.get(
  '/admin/visitors/leads',
  asyncHandler(async (req, res) => {
    const days = Math.min(30, Math.max(1, Number(req.query.days) || 7));
    const from = karachiDayKey(new Date(Date.now() - (days - 1) * 86400000));
    const range = { from, to: karachiDayKey() };
    const [rows, sets] = await Promise.all([visitorRows(range), visitorsWhoDid(range)]);
    const people = await whoAre(rows);
    // Also leave out anyone whose account placed an order in this period from another browser.
    const orderedUsers = new Set(
      (await MallEvent.distinct('userId', { day: { $gte: range.from, $lte: range.to }, type: 'order', userId: { $ne: null } })).map(String)
    );
    const leads = [];
    for (const r of rows) {
      if (!sets.cart.has(r.visitorId) || sets.order.has(r.visitorId)) continue;
      if (r.userId && orderedUsers.has(String(r.userId))) continue;
      const who = identity(r, people);
      if (!who.phone && !who.email) continue;
      const cart = r.guestId ? people.cartMap.get(r.guestId) : null;
      leads.push({
        visitorId: r.visitorId,
        label: who.name || `Visitor ${shortId(r.visitorId)}`,
        name: who.name,
        phone: who.phone,
        email: who.email,
        reachedCheckout: sets.checkout.has(r.visitorId),
        items: (cart?.status === 'active' ? cart.items : []).map((i) => ({ title: i.title, qty: i.qty, href: i.href })),
        source: r.source || '',
        city: r.city || '',
        days: r.days,
        lastSeenAt: r.lastSeenAt,
      });
    }
    leads.sort((a, b) => Number(b.reachedCheckout) - Number(a.reachedCheckout) || new Date(b.lastSeenAt) - new Date(a.lastSeenAt));
    res.json({ range, leads });
  })
);

/* ---------- blacklist one visitor (browser, cart cookies, account, phone, email) ---------- */
router.post(
  '/admin/visitors/:visitorId/block',
  asyncHandler(async (req, res) => {
    const visitorId = String(req.params.visitorId).slice(0, 64);
    const who = await visitorSignals(visitorId);
    if (who.user?.role === 'admin') throw new HttpError(400, 'Admins cannot be blocked.');
    const reason = String(req.body?.reason || '').trim().slice(0, 240) || BLACKLIST_MESSAGE;
    const base = { visitorId, reason, label: who.label, createdBy: req.mallUserId || null };

    const blocks = [await upsertBlock({ ...base, kind: 'guest', value: visitorId })];
    for (const guestId of who.guestIds) {
      if (guestId !== visitorId) blocks.push(await upsertBlock({ ...base, kind: 'guest', value: guestId }));
    }
    if (who.user) {
      who.user.blocked = true;
      await who.user.save();
      blocks.push(await upsertBlock({ ...base, kind: 'user', value: String(who.user._id) }));
    }
    // A signed-in account already covers its own phone and email; these are what a guest typed.
    for (const phone of who.phones) {
      if (phone !== normalizePhone(who.user?.phone || '')) blocks.push(await upsertBlock({ ...base, kind: 'phone', value: phone }));
    }
    for (const email of who.emails) {
      if (email !== normalizeEmail(who.user?.email || '')) blocks.push(await upsertBlock({ ...base, kind: 'email', value: email }));
    }
    res.json({ ok: true, blocked: true, count: blocks.filter(Boolean).length });
  })
);

router.delete(
  '/admin/visitors/:visitorId/block',
  asyncHandler(async (req, res) => {
    const visitorId = String(req.params.visitorId).slice(0, 64);
    const who = await visitorSignals(visitorId);
    const ops = [
      deactivateBlocks({ visitorId }),
      deactivateBlocks({ kind: 'guest', value: { $in: [visitorId, ...who.guestIds] } }),
      ...(who.phones.length ? [deactivateBlocks({ kind: 'phone', value: { $in: who.phones } })] : []),
      ...(who.emails.length ? [deactivateBlocks({ kind: 'email', value: { $in: who.emails } })] : []),
    ];
    if (who.user) {
      who.user.blocked = false;
      ops.push(who.user.save(), deactivateBlocks({ kind: 'user', value: String(who.user._id) }));
      if (who.user.phone) ops.push(deactivateBlocks({ kind: 'phone', value: normalizePhone(who.user.phone) }));
      if (who.user.email) ops.push(deactivateBlocks({ kind: 'email', value: normalizeEmail(who.user.email) }));
    }
    await Promise.all(ops);
    res.json({ ok: true, blocked: false });
  })
);

/* ---------- one visitor: full history ---------- */
router.get(
  '/admin/visitors/:visitorId',
  asyncHandler(async (req, res) => {
    const visitorId = String(req.params.visitorId).slice(0, 64);
    const visits = await MallVisit.find({ visitorId }).sort({ day: -1 }).limit(90).lean();
    if (!visits.length) throw new HttpError(404, 'Visitor not found');
    const userId = visits.find((v) => v.userId)?.userId || null;
    // Same person on other phones / computers, once we know who they are.
    const browsers = userId ? await MallVisit.distinct('visitorId', { userId }) : [visitorId];
    const ids = [...new Set([visitorId, ...browsers])];
    const [events, allVisits, user, carts, orders] = await Promise.all([
      MallEvent.find({ visitorId: { $in: ids } }).sort({ at: -1 }).limit(1500).lean(),
      ids.length > 1 ? MallVisit.find({ visitorId: { $in: ids } }).sort({ day: -1 }).limit(200).lean() : visits,
      userId ? MallCustomer.findById(userId).select('name phone email avatar createdAt source googleId role').lean() : null,
      MallCart.find({ $or: [{ guestId: { $in: visits.map((v) => v.guestId).filter(Boolean) } }, ...(userId ? [{ user: userId }] : [])] })
        .sort({ lastSeenAt: -1 })
        .limit(5)
        .lean(),
      userId
        ? MallOrder.find({ user: userId }).sort({ createdAt: -1 }).limit(10).select('orderNumber total status createdAt').lean()
        : [],
    ]);
    const contact = carts.find((c) => c.contact?.phone || c.contact?.name)?.contact || null;
    const first = allVisits[allVisits.length - 1];
    const dayInfo = new Map(allVisits.map((v) => [`${v.visitorId}|${v.day}`, v]));

    // Group events by day, oldest first inside a day, with time spent on each page.
    const days = new Map();
    for (const e of [...events].reverse()) {
      const list = days.get(e.day) || [];
      list.push(e);
      days.set(e.day, list);
    }
    const timeline = [...days.entries()]
      .sort((a, b) => (a[0] < b[0] ? 1 : -1))
      .map(([day, list]) => {
        const rows = list.map((e, i) => {
          const next = list.slice(i + 1).find((n) => n.visitorId === e.visitorId);
          const gap = next ? new Date(next.at) - new Date(e.at) : 0;
          return {
            type: e.type,
            at: e.at,
            path: e.path,
            title: e.title,
            query: e.query,
            qty: e.qty,
            value: e.value,
            ref: e.ref,
            seconds: ['page', 'product', 'search', 'checkout'].includes(e.type) && gap > 0 && gap < 30 * 60 * 1000 ? Math.round(gap / 1000) : null,
            browser: ids.length > 1 ? e.visitorId : undefined,
          };
        });
        const v = dayInfo.get(`${visitorId}|${day}`) || allVisits.find((x) => x.day === day) || {};
        return { day, source: v.source || '', device: v.device || '', city: v.city || '', landing: v.landing || '', events: rows };
      });

    const latest = visits[0];
    const blockedNow = (await blockedVisitorIds(visits.map((v) => ({ visitorId, guestId: v.guestId, userId: v.userId })))).has(visitorId);
    res.json({
      visitor: {
        visitorId,
        label: user?.name || contact?.name || `Visitor ${shortId(visitorId)}`,
        name: user?.name || contact?.name || '',
        phone: user?.phone || contact?.phone || '',
        email: user?.email || contact?.email || '',
        avatar: user?.avatar || '',
        signedIn: Boolean(user),
        joinedWith: user?.source === 'google' ? 'Google' : user ? 'Account' : '',
        google: Boolean(user?.googleId),
        memberSince: user?.createdAt || null,
        firstDay: first?.day || latest.day,
        totalDays: new Set(allVisits.map((v) => v.day)).size,
        browsers: ids.length,
        device: latest.device || '',
        os: latest.os || '',
        browser: latest.browser || '',
        city: latest.city || '',
        region: latest.region || '',
        source: first?.source || latest.source || '',
        campaign: first?.campaign || '',
        live: latest.lastSeenAt && Date.now() - new Date(latest.lastSeenAt).getTime() < LIVE_MS,
        blocked: blockedNow,
        isAdmin: user?.role === 'admin',
      },
      carts: carts.map((c) => ({ status: c.status, items: c.items.map((i) => ({ title: i.title, qty: i.qty, href: i.href })), lastSeenAt: c.lastSeenAt })),
      orders: orders.map((o) => ({ id: String(o._id), orderNumber: o.orderNumber, total: o.total, status: o.status, createdAt: o.createdAt })),
      timeline,
    });
  })
);

export default router;
