import { Router } from 'express';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import { shopperKey } from './lib/shopperKey.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { validate } from '../middleware/validate.js';
import { Department } from './models/Department.js';
import { Category } from './models/Category.js';
import { Product } from './models/Product.js';
import { MallOrder } from './models/MallOrder.js';
import { MallCustomer } from './models/MallCustomer.js';
import { MallSetting } from './models/Setting.js';
import { Review } from './models/Review.js';
import { Notify } from './models/Notify.js';
import { ProductVendor } from './models/Vendor.js';
import { presentCategory, presentDepartment, presentProduct } from './lib/present.js';
import { nestCategories, resolveExtraCategoryIds, resolveProductCategoryIds } from './lib/categoryTree.js';
import { createProductUploadUrl, r2Configured } from './lib/r2.js';
import { presentReview, refreshProductRating } from './lib/reviews.js';
import { pingRevalidate } from './lib/revalidate.js';
import { refundOrderCredits } from './lib/rewards.js';
import { loyaltyReport, syncLoyaltyForOrder } from './lib/loyalty.js';
import { bumpOrdersRevision } from './lib/catalogRevision.js';
import { AGE_BANDS, AUDIENCES, ORDER_STATUSES, RESERVED_SLUGS } from './constants.js';
import { DEFAULT_SALE_BANNER } from './lib/saleBanner.js';
import { loadShippingSettings, saveShippingSettings } from './lib/shipping.js';
import {
  buildPricingSnapshot,
  liveProfitOf,
  loadPricingSettings,
  pricingSummary,
  savePricingSettings,
} from './lib/pricing.js';
import { calculatePricing, pricingSettingsError, normalizePricingSettings } from './lib/pricingMath.js';
import { loadHeroSlides, saveHeroSlides } from './lib/heroSlides.js';
import {
  adminReviewSchema,
  adminReviewUpdateSchema,
  categorySchema,
  departmentSchema,
  heroSlidesSchema,
  homeSchema,
  loginSchema,
  productSchema,
  saleBannerSchema,
  shippingSettingsSchema,
  pricingSettingsSchema,
  pricingCalculateSchema,
  orderStatusSchema,
  supportAdminStatusSchema,
  supportReplySchema,
} from './validators.js';
import {
  requireMallAdmin,
  setMallCookie,
  signMallToken,
} from './middleware/mallAuth.js';
import { SupportThread } from './models/SupportThread.js';
import { SupportMessage } from './models/SupportMessage.js';
import { MallVisit } from './models/MallVisit.js';
import { MallCart } from './models/MallCart.js';
import { MallBlocklist } from './models/MallBlocklist.js';
import { karachiDayKey, karachiDayRange } from './lib/analyticsDay.js';
import { dateMatch, karachiTodayStart, readDateRange } from './lib/dateRange.js';
import { ensureResumeToken } from './lib/cartResume.js';
import { appendMessage, presentMessage, presentThread } from './lib/support.js';
import { readSupportRevision } from './lib/catalogRevision.js';
import { normalizePhone } from './lib/phone.js';
import { avatarUrlFor, decodeAvatar, withAvatars } from './lib/avatars.js';
import { customerProfile } from './lib/customerProfile.js';
import { assertCourierEditable, presentParcel } from './lib/postex.js';
import { seoHealthMany } from './lib/seoHealth.js';
import {
  BLACKLIST_MESSAGE,
  collapseCustomerContactBlocks,
  deactivateBlocks,
  normalizeEmail,
  presentBlock,
  upsertBlock,
} from './lib/blocklist.js';

const ABANDON_AFTER_MS = 2 * 60 * 60 * 1000;

function cartIdleKind(cart, abandonCutoff = new Date(Date.now() - ABANDON_AFTER_MS)) {
  const lastSeen = cart.lastSeenAt || cart.updatedAt || new Date(0);
  if (cart.status === 'converted' || !(cart.itemCount > 0)) return 'empty';
  return lastSeen <= abandonCutoff ? 'abandoned' : 'open';
}

function presentAdminCart(cart, abandonCutoff = new Date(Date.now() - ABANDON_AFTER_MS)) {
  const lastSeenAt = cart.lastSeenAt || cart.updatedAt;
  const kind = cartIdleKind(cart, abandonCutoff);
  const idleMs = Math.max(0, Date.now() - new Date(lastSeenAt || 0).getTime());
  return {
    id: String(cart._id),
    guestId: cart.guestId || '',
    userId: cart.user ? String(cart.user) : '',
    resumeToken: cart.resumeToken || '',
    itemCount: cart.itemCount || 0,
    items: (cart.items || []).map((item) => ({
      productId: item.productId,
      title: item.title,
      slug: item.slug || '',
      href: item.href || '',
      qty: item.qty,
      image: item.image || '',
    })),
    contact: {
      name: cart.contact?.name || '',
      phone: cart.contact?.phone || '',
      email: cart.contact?.email || '',
      city: cart.contact?.city || '',
    },
    checkoutAt: cart.checkoutAt || null,
    registered: Boolean(cart.user),
    lastSeenAt,
    createdAt: cart.createdAt,
    updatedAt: cart.updatedAt,
    status: cart.status,
    kind,
    idleHours: Math.round((idleMs / 36e5) * 10) / 10,
  };
}

async function presentAdminCarts(carts, abandonCutoff) {
  const out = [];
  for (const cart of carts) {
    await ensureResumeToken(cart);
    out.push(presentAdminCart(cart, abandonCutoff));
  }
  return withAvatars(out, (cart) => ({ id: cart.userId, phone: cart.contact?.phone }));
}

/** Orders with the shopper's profile photo link (their account, else an account on the same phone). */
function ordersWithAvatars(orders) {
  return withAvatars(orders.map(presentAdminOrder), (order) => ({
    id: order.userId,
    phone: order.customer?.phone,
  }));
}

async function orderWithAvatar(order) {
  const [one] = await ordersWithAvatars([order]);
  return one;
}

/** Support chats are matched to an account by phone. */
function threadsWithAvatars(threads) {
  return withAvatars(threads.map(presentThread), (thread) => ({ phone: thread.phone }));
}

async function threadWithAvatar(thread) {
  const [one] = await threadsWithAvatars([thread]);
  return one;
}

/** @deprecated alias — dashboard still uses this name */
function presentAbandonedCart(cart) {
  return presentAdminCart(cart);
}

/** A product is on sale when its sale price is set and below the normal price. */
const ON_SALE_EXPR = {
  $and: [{ $gt: [{ $ifNull: ['$salePrice', 0] }, 0] }, { $lt: ['$salePrice', '$price'] }],
};

const admin = Router();
const writeLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 80, keyGenerator: shopperKey });

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function assertSlug(slug) {
  const clean = String(slug || '').trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(clean)) {
    throw new HttpError(400, 'Slug should use lowercase letters, numbers and dashes.');
  }
  if (RESERVED_SLUGS.includes(clean)) {
    throw new HttpError(400, `"${clean}" is reserved and cannot be a department or category.`);
  }
  return clean;
}

function applyEffectivePrice(body) {
  const price = body.price;
  const sale = body.salePrice;
  body.effectivePrice = sale > 0 && sale < price ? sale : price;
  return body;
}

function presentAdminOrder(order) {
  const doc = order.toObject ? order.toObject() : order;
  return {
    id: String(doc._id),
    orderNumber: doc.orderNumber,
    items: (doc.items || []).map((item) => ({
      productId: item.product ? String(item.product) : null,
      title: item.title,
      slug: item.slug,
      image: item.image,
      unitPrice: item.unitPrice,
      qty: item.qty,
    })),
    customer: doc.customer || {},
    userId: doc.user ? String(doc.user._id || doc.user) : '',
    payment: {
      method: doc.payment?.method,
      status: doc.payment?.status,
      advancePlan: doc.payment?.advancePlan || 'none',
      discountPercent: doc.payment?.discountPercent || 0,
      discountAmount: doc.payment?.discountAmount || doc.discountAmount || 0,
      creditsUsed: doc.payment?.creditsUsed || 0,
      creditsRefunded: Boolean(doc.payment?.creditsRefunded),
      loyaltyAmount: doc.payment?.loyaltyAmount || 0,
      advancePercent: doc.payment?.advancePercent || 0,
      advanceAmount: doc.payment?.advanceAmount || 0,
      balanceAmount: doc.payment?.balanceAmount || 0,
      advanceStatus: doc.payment?.advanceStatus || 'none',
      receipt: doc.payment?.receipt?.url
        ? {
            url: doc.payment.receipt.url,
            fileName: doc.payment.receipt.fileName || '',
            mimeType: doc.payment.receipt.mimeType || '',
            uploadedAt: doc.payment.receipt.uploadedAt,
          }
        : null,
    },
    shipping: { ...(doc.shipping || { fee: 0 }), postex: undefined },
    postex: presentParcel(doc),
    settlement: doc.settlement?.batch
      ? { batch: String(doc.settlement.batch), date: doc.settlement.date || "", expected: doc.settlement.expected || 0 }
      : null,
    pricing: doc.pricing || null,
    subtotal: doc.subtotal,
    discountAmount: doc.discountAmount || doc.payment?.discountAmount || 0,
    total: doc.total,
    fragile: !!doc.fragile,
    status: doc.status,
    source: doc.source,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function presentAdminCustomer(customer) {
  const doc = customer?.toObject ? customer.toObject() : customer || {};
  return {
    id: String(doc._id),
    name: doc.name || '',
    email: doc.email || '',
    phone: doc.phone || '',
    role: doc.role || 'customer',
    blocked: Boolean(doc.blocked),
    emailVerified: doc.emailStatus === 'verified' || Boolean(doc.googleId),
    wishlistCount: Array.isArray(doc.wishlist) ? doc.wishlist.length : 0,
    orderCount: Number(doc.orderCount) || 0,
    cancelledCount: Number(doc.cancelledCount) || 0,
    // A link to the photo, never the photo itself (lists only know whether one exists).
    avatarUrl: doc.avatar || doc.hasAvatar ? avatarUrlFor(doc._id, doc.updatedAt) : '',
    createdAt: doc.createdAt,
  };
}

function customerOrderQuery(customer) {
  const clauses = [{ user: customer._id }];
  if (customer.phone) clauses.push({ 'customer.phone': customer.phone });
  return { $or: clauses };
}

/** Google readiness of every product (the catalogue is small), so copied descriptions can be spotted. */
async function catalogSeoHealth() {
  const all = await Product.find({}).select('title description highlights images status').lean();
  return { all, health: seoHealthMany(all) };
}

function presentAdminProduct(product) {
  const base = presentProduct(product, { detail: true });
  const doc = product.toObject ? product.toObject() : product;
  const leafId = doc.category?._id ? String(doc.category._id) : String(doc.category || '');
  const parentId = doc.categoryParent?._id
    ? String(doc.categoryParent._id)
    : doc.categoryParent
      ? String(doc.categoryParent)
      : leafId;
  const leafIsChild = parentId && leafId && parentId !== leafId;
  return {
    ...base,
    sku: doc.sku || '',
    status: doc.status,
    stock: doc.stock,
    departmentId: doc.department?._id ? String(doc.department._id) : String(doc.department || ''),
    categoryId: parentId,
    subcategoryId: leafIsChild ? leafId : '',
    extraCategoryIds: (doc.extraCategories || []).map((item) => String(item?._id || item)),
    description: doc.description || '',
    highlights: doc.highlights || [],
    tags: doc.tags || [],
    weightGrams: doc.weightGrams || null,
    seo: doc.seo || {},
    pricing: doc.pricing || null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export async function loadSaleBanner() {
  const doc = await MallSetting.findOne({ key: 'saleBanner' }).lean();
  return { ...DEFAULT_SALE_BANNER, ...(doc?.value || {}) };
}

/** Public banner payload used by the storefront top bar. */
admin.get(
  '/settings/banner',
  asyncHandler(async (_req, res) => {
    res.json({ banner: await loadSaleBanner() });
  })
);

/** Home page banner slider: active slides only. */
admin.get(
  '/settings/hero',
  asyncHandler(async (_req, res) => {
    res.json({ slides: (await loadHeroSlides()).filter((slide) => slide.active !== false) });
  })
);

admin.post(
  '/admin/auth/login',
  writeLimit,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const customer = await MallCustomer.findOne({ email: req.body.email.toLowerCase() });
    if (!customer || customer.role !== 'admin') {
      throw new HttpError(401, 'Admin email or password is wrong.');
    }
    const ok = await bcrypt.compare(req.body.password, customer.passwordHash || '');
    if (!ok) throw new HttpError(401, 'Admin email or password is wrong.');
    const token = signMallToken(customer);
    setMallCookie(res, token);
    res.json({
      customer: {
        id: String(customer._id),
        name: customer.name,
        email: customer.email,
        role: customer.role,
      },
    });
  })
);

admin.get(
  '/admin/me',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    if (req.mallUserId) {
      const customer = await MallCustomer.findById(req.mallUserId);
      if (!customer || customer.role !== 'admin') throw new HttpError(403, 'Admin only');
      return res.json({
        customer: {
          id: String(customer._id),
          name: customer.name,
          email: customer.email,
          role: customer.role,
        },
      });
    }
    res.json({ customer: { id: 'token', name: 'Admin', email: '', role: 'admin' } });
  })
);

/** Live nav badges: new orders, support unread, carts with items still waiting. */
admin.get(
  '/admin/badges',
  requireMallAdmin,
  asyncHandler(async (_req, res) => {
    const abandonCutoff = new Date(Date.now() - ABANDON_AFTER_MS);
    const cartBase = { status: { $ne: 'converted' }, itemCount: { $gt: 0 } };
    const [newOrders, supportUnread, openCarts, abandonedCarts] = await Promise.all([
      MallOrder.countDocuments({ status: 'new' }),
      SupportThread.aggregate([{ $group: { _id: null, count: { $sum: '$unreadAdmin' } } }]),
      MallCart.countDocuments({ ...cartBase, lastSeenAt: { $gt: abandonCutoff } }),
      MallCart.countDocuments({ ...cartBase, lastSeenAt: { $lte: abandonCutoff } }),
    ]);
    res.set('Cache-Control', 'no-store');
    res.json({
      newOrders,
      supportUnread: supportUnread[0]?.count || 0,
      openCarts,
      abandonedCarts,
      activeCarts: openCarts + abandonedCarts,
    });
  })
);

admin.get(
  '/admin/dashboard',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    // Optional dates: revenue, orders, status mix, top products and visits follow them. "Today" cards never do.
    const range = readDateRange(req.query);
    const dated = dateMatch(req.query);
    const since = new Date();
    since.setDate(since.getDate() - 13);
    since.setHours(0, 0, 0, 0);

    // Revenue is booked only after successful delivery.
    const deliveredOnly = { status: 'delivered' };

    const todayStart = karachiTodayStart();

    const todayKey = karachiDayKey();
    const visitDays = karachiDayRange(30);
    const visitSince = visitDays[0];
    const abandonCutoff = new Date(Date.now() - ABANDON_AFTER_MS);
    const openCartFilter = { status: { $ne: 'converted' }, itemCount: { $gt: 0 } };
    const abandonedFilter = { ...openCartFilter, lastSeenAt: { $lte: abandonCutoff } };
    const abandonedTodayFilter = {
      ...abandonedFilter,
      lastSeenAt: { $gte: todayStart, $lte: abandonCutoff },
    };

    const [
      productCount,
      activeProducts,
      draftProducts,
      archivedProducts,
      lowStock,
      outOfStock,
      customerCount,
      adminCount,
      orderCount,
      todayOrders,
      revenueAgg,
      todayRevenueAgg,
      statusRows,
      dailyRows,
      topRows,
      recentOrders,
      visitsToday,
      visitsAllTime,
      visitDayRows,
      openCarts,
      abandonedCarts,
      abandonedToday,
      abandonedList,
    ] = await Promise.all([
      Product.countDocuments({}),
      Product.countDocuments({ status: 'active' }),
      Product.countDocuments({ status: 'draft' }),
      Product.countDocuments({ status: 'archived' }),
      Product.countDocuments({ status: 'active', stock: { $gt: 0, $lte: 5 } }),
      Product.countDocuments({ status: 'active', stock: { $lte: 0 } }),
      MallCustomer.countDocuments({ role: { $ne: 'admin' } }),
      MallCustomer.countDocuments({ role: 'admin' }),
      MallOrder.countDocuments(dated),
      MallOrder.countDocuments({ createdAt: { $gte: todayStart } }),
      MallOrder.aggregate([
        { $match: { ...deliveredOnly, ...dated } },
        { $group: { _id: null, revenue: { $sum: '$total' }, orders: { $sum: 1 } } },
      ]),
      MallOrder.aggregate([
        { $match: { createdAt: { $gte: todayStart }, ...deliveredOnly } },
        { $group: { _id: null, revenue: { $sum: '$total' }, orders: { $sum: 1 } } },
      ]),
      MallOrder.aggregate([{ $match: dated }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      MallOrder.aggregate([
        { $match: { createdAt: { $gte: since }, ...deliveredOnly } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            revenue: { $sum: '$total' },
            orders: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      MallOrder.aggregate([
        { $match: { ...deliveredOnly, ...dated } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.slug',
            title: { $first: '$items.title' },
            qty: { $sum: '$items.qty' },
            revenue: { $sum: { $multiply: ['$items.qty', '$items.unitPrice'] } },
          },
        },
        { $sort: { qty: -1 } },
        { $limit: 6 },
      ]),
      MallOrder.find({}).sort({ createdAt: -1 }).limit(8),
      MallVisit.countDocuments({ day: todayKey }),
      MallVisit.countDocuments(range ? { day: { $gte: range.from, $lte: range.to } } : {}),
      MallVisit.aggregate([
        { $match: { day: { $gte: visitSince } } },
        { $group: { _id: '$day', visits: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      MallCart.countDocuments(openCartFilter),
      MallCart.countDocuments(abandonedFilter),
      MallCart.countDocuments(abandonedTodayFilter),
      MallCart.find(abandonedFilter).sort({ lastSeenAt: -1 }).limit(12).lean(),
    ]);

    const dayMap = Object.fromEntries(dailyRows.map((row) => [row._id, row]));
    const salesByDay = [];
    for (let i = 0; i < 14; i += 1) {
      const day = new Date(since);
      day.setDate(since.getDate() + i);
      const key = day.toISOString().slice(0, 10);
      salesByDay.push({
        date: key,
        revenue: dayMap[key]?.revenue || 0,
        orders: dayMap[key]?.orders || 0,
      });
    }

    const ordersByStatus = ORDER_STATUSES.map((status) => ({
      status,
      count: statusRows.find((row) => row._id === status)?.count || 0,
    }));

    const visitMap = Object.fromEntries(visitDayRows.map((row) => [row._id, row.visits]));
    const visitsByDay = visitDays.map((date) => ({
      date,
      visits: visitMap[date] || 0,
    }));

    res.json({
      range: range ? { from: range.from, to: range.to } : null,
      summary: {
        revenue: revenueAgg[0]?.revenue || 0,
        orders: revenueAgg[0]?.orders || 0,
        orderCount,
        todayOrders,
        todayRevenue: todayRevenueAgg[0]?.revenue || 0,
        productCount,
        activeProducts,
        draftProducts,
        archivedProducts,
        lowStock,
        outOfStock,
        customerCount,
        adminCount,
        avgOrderValue:
          revenueAgg[0]?.orders > 0
            ? Math.round((revenueAgg[0].revenue / revenueAgg[0].orders) * 100) / 100
            : 0,
        visitsToday,
        visitsAllTime,
        openCarts,
        abandonedCarts,
        abandonedToday,
      },
      salesByDay,
      visitsByDay,
      ordersByStatus,
      topProducts: topRows.map((row) => ({
        slug: row._id,
        title: row.title,
        qty: row.qty,
        revenue: row.revenue,
      })),
      recentOrders: await ordersWithAvatars(recentOrders),
      abandonedCartList: await presentAdminCarts(abandonedList, abandonCutoff),
    });
  })
);

admin.get(
  '/admin/products',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const query = {};
    if (req.query.status) query.status = String(req.query.status);
    Object.assign(query, dateMatch(req.query));
    // Same rules as the dashboard cards: only products on the store count as low / out of stock.
    if (req.query.stock === 'low') Object.assign(query, { status: 'active', stock: { $gt: 0, $lte: 5 } });
    if (req.query.stock === 'out') Object.assign(query, { status: 'active', stock: { $lte: 0 } });
    if (req.query.sale === '1') Object.assign(query, { status: 'active', $expr: ON_SALE_EXPR });
    if (req.query.q) {
      const pattern = new RegExp(escapeRegex(String(req.query.q).trim()), 'i');
      query.$or = [{ title: pattern }, { slug: pattern }, { brand: pattern }, { sku: pattern }];
    }
    // Google readiness: ?seo=weak (pages Google is likely to skip), ?seo=improve (almost there) or ?seo=work (both).
    // Only products on the store count: drafts are not on Google.
    const seo = await catalogSeoHealth();
    const liveSeo = seo.all.filter((p) => p.status === 'active').map((p) => ({ id: p._id, level: seo.health.get(String(p._id))?.level }));
    const SEO_FILTERS = { weak: ['weak'], improve: ['improve'], work: ['weak', 'improve'] };
    const wanted = SEO_FILTERS[req.query.seo];
    if (wanted) {
      query._id = { $in: liveSeo.filter((p) => wanted.includes(p.level)).map((p) => p.id) };
    }
    const [total, items, statRows] = await Promise.all([
      Product.countDocuments(query),
      Product.find(query)
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('department', 'name slug')
        .populate('category', 'name slug emoji parent')
        .populate('categoryParent', 'name slug emoji'),
      // Whole-catalogue numbers for the cards at the top of Admin → Products.
      Product.aggregate([
        {
          $group: {
            _id: null,
            all: { $sum: 1 },
            live: { $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] } },
            drafts: { $sum: { $cond: [{ $eq: ['$status', 'draft'] }, 1, 0] } },
            archived: { $sum: { $cond: [{ $eq: ['$status', 'archived'] }, 1, 0] } },
            lowStock: {
              $sum: {
                $cond: [
                  { $and: [{ $eq: ['$status', 'active'] }, { $gt: ['$stock', 0] }, { $lte: ['$stock', 5] }] },
                  1,
                  0,
                ],
              },
            },
            outOfStock: {
              $sum: { $cond: [{ $and: [{ $eq: ['$status', 'active'] }, { $lte: [{ $ifNull: ['$stock', 0] }, 0] }] }, 1, 0] },
            },
            onSale: { $sum: { $cond: [{ $and: [{ $eq: ['$status', 'active'] }, ON_SALE_EXPR] }, 1, 0] } },
          },
        },
      ]),
    ]);
    const stats = statRows[0] || { all: 0, live: 0, drafts: 0, archived: 0, lowStock: 0, outOfStock: 0, onSale: 0 };
    delete stats._id;
    stats.seoWeak = liveSeo.filter((p) => p.level === 'weak').length;
    stats.seoImprove = liveSeo.filter((p) => p.level === 'improve').length;
    stats.seoGood = liveSeo.filter((p) => p.level === 'good').length;
    const vendorCounts = await ProductVendor.aggregate([
      { $match: { product: { $in: items.map((item) => item._id) } } },
      { $group: { _id: '$product', count: { $sum: 1 } } },
    ]);
    const vendorCount = new Map(vendorCounts.map((row) => [String(row._id), row.count]));
    const { settings: pricingSettings } = await loadPricingSettings();
    res.json({
      items: items.map((item) => ({
        ...presentAdminProduct(item),
        seoHealth: seo.health.get(String(item._id)) || null,
        vendorCount: vendorCount.get(String(item._id)) || 0,
        profit: liveProfitOf(item, pricingSettings),
      })),
      total,
      page,
      pages: Math.ceil(total / limit),
      stats,
    });
  })
);

admin.get(
  '/admin/products/:id',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id)
      .populate('department', 'name slug')
      .populate('category', 'name slug emoji parent')
      .populate('categoryParent', 'name slug emoji');
    if (!product) throw new HttpError(404, 'Product not found');
    const seo = await catalogSeoHealth();
    const health = seo.health.get(String(product._id));
    // The form checks the rest while typing; only "copied from another product" needs the whole catalogue.
    res.json({ product: presentAdminProduct(product), seoCopiedFrom: health?.copiedFrom || '' });
  })
);

admin.get(
  '/admin/products/:id/reviews',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id).select('_id slug title ratingAvg ratingCount');
    if (!product) throw new HttpError(404, 'Product not found');
    const reviews = await Review.find({ product: product._id }).sort({ createdAt: -1 }).limit(200);
    res.json({
      product: {
        id: String(product._id),
        title: product.title,
        slug: product.slug,
        ratingAvg: product.ratingAvg || 0,
        ratingCount: product.ratingCount || 0,
      },
      reviews: reviews.map(presentReview),
    });
  })
);

admin.post(
  '/admin/products/:id/reviews',
  requireMallAdmin,
  validate(adminReviewSchema),
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) throw new HttpError(404, 'Product not found');
    const review = await Review.create({
      product: product._id,
      name: req.body.name,
      rating: req.body.rating,
      title: req.body.title || '',
      text: req.body.text,
      city: req.body.city || '',
      source: 'admin',
    });
    const rating = await refreshProductRating(product._id);
    pingRevalidate(['products', `product:${product.slug}`]);
    res.status(201).json({ review: presentReview(review), rating });
  })
);

admin.patch(
  '/admin/reviews/:id',
  requireMallAdmin,
  validate(adminReviewUpdateSchema),
  asyncHandler(async (req, res) => {
    const review = await Review.findById(req.params.id);
    if (!review) throw new HttpError(404, 'Review not found');
    if (req.body.name != null) review.name = req.body.name;
    if (req.body.rating != null) review.rating = req.body.rating;
    if (req.body.title != null) review.title = req.body.title;
    if (req.body.text != null) review.text = req.body.text;
    if (req.body.city != null) review.city = req.body.city;
    await review.save();

    const product = await Product.findById(review.product).select('slug');
    const rating = await refreshProductRating(review.product);
    if (product?.slug) pingRevalidate(['products', `product:${product.slug}`]);
    res.json({ review: presentReview(review), rating });
  })
);

admin.delete(
  '/admin/reviews/:id',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    const review = await Review.findById(req.params.id);
    if (!review) throw new HttpError(404, 'Review not found');
    const productId = review.product;
    await Review.deleteOne({ _id: review._id });
    const product = await Product.findById(productId).select('slug');
    const rating = await refreshProductRating(productId);
    if (product?.slug) pingRevalidate(['products', `product:${product.slug}`]);
    res.json({ ok: true, rating });
  })
);

admin.get(
  '/admin/uploads/status',
  requireMallAdmin,
  asyncHandler(async (_req, res) => {
    res.json({ configured: r2Configured() });
  })
);

admin.post(
  '/admin/uploads/sign',
  requireMallAdmin,
  writeLimit,
  asyncHandler(async (req, res) => {
    const signed = await createProductUploadUrl({
      filename: req.body?.filename,
      contentType: req.body?.contentType,
      kind: req.body?.kind === 'video' ? 'video' : 'image',
      size: req.body?.size,
    });
    res.json(signed);
  })
);

admin.post(
  '/admin/products',
  requireMallAdmin,
  validate(productSchema),
  asyncHandler(async (req, res) => {
    const body = applyEffectivePrice({ ...req.body, slug: assertSlug(req.body.slug) });
    body.department = body.departmentId;
    const resolved = await resolveProductCategoryIds(body.categoryId, body.subcategoryId || null);
    body.category = resolved.category;
    body.categoryParent = resolved.categoryParent;
    body.extraCategories = await resolveExtraCategoryIds(body.extraCategoryIds, {
      department: body.department,
      primary: resolved.category,
    });
    delete body.extraCategoryIds;
    if (body.isNew != null) body.newlyAdded = body.isNew;
    delete body.isNew;
    delete body.departmentId;
    delete body.categoryId;
    delete body.subcategoryId;
    if (body.pricing) {
      const { settings: pricingSettings } = await loadPricingSettings();
      body.pricing = buildPricingSnapshot(body.pricing, body, pricingSettings);
    }
    const exists = await Product.findOne({ slug: body.slug }).select('_id');
    if (exists) throw new HttpError(400, 'A product with this slug already exists.');
    const product = await Product.create(body);
    pingRevalidate(['products', 'departments', 'home', `product:${product.slug}`]);
    const full = await Product.findById(product._id)
      .populate('department', 'name slug')
      .populate('category', 'name slug emoji parent')
      .populate('categoryParent', 'name slug emoji');
    res.status(201).json({ product: presentAdminProduct(full) });
  })
);

admin.patch(
  '/admin/products/:id',
  requireMallAdmin,
  validate(productSchema.partial()),
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) throw new HttpError(404, 'Product not found');
    const body = { ...req.body };
    if (body.slug) {
      body.slug = assertSlug(body.slug);
      const clash = await Product.findOne({ slug: body.slug, _id: { $ne: product._id } }).select('_id');
      if (clash) throw new HttpError(400, 'A product with this slug already exists.');
    }
    if (body.departmentId) {
      body.department = body.departmentId;
      delete body.departmentId;
    }
    if (body.categoryId) {
      const resolved = await resolveProductCategoryIds(body.categoryId, body.subcategoryId || null);
      body.category = resolved.category;
      body.categoryParent = resolved.categoryParent;
      delete body.categoryId;
      delete body.subcategoryId;
    } else {
      delete body.subcategoryId;
    }
    if (body.extraCategoryIds) {
      body.extraCategories = await resolveExtraCategoryIds(body.extraCategoryIds, {
        department: body.department || product.department,
        primary: body.category || product.category,
      });
      delete body.extraCategoryIds;
    } else if (body.department && String(body.department) !== String(product.department)) {
      body.extraCategories = [];
    }
    if (body.isNew != null) {
      body.newlyAdded = body.isNew;
      delete body.isNew;
    }
    const pricingInput = body.pricing;
    delete body.pricing;
    Object.assign(product, body);
    if (body.price != null || body.salePrice !== undefined) {
      applyEffectivePrice(product);
    }
    if (pricingInput || ((body.price != null || body.salePrice !== undefined) && product.pricing?.buyingPrice > 0)) {
      const { settings: pricingSettings } = await loadPricingSettings();
      const current = product.pricing?.toObject ? product.pricing.toObject() : product.pricing || {};
      product.pricing = buildPricingSnapshot({ ...current, ...(pricingInput || {}) }, product, pricingSettings);
    }
    await product.save();
    pingRevalidate(['products', 'departments', 'home', `product:${product.slug}`]);
    const full = await Product.findById(product._id)
      .populate('department', 'name slug')
      .populate('category', 'name slug emoji parent')
      .populate('categoryParent', 'name slug emoji');
    res.json({ product: presentAdminProduct(full) });
  })
);

admin.delete(
  '/admin/products/:id',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) throw new HttpError(404, 'Product not found');
    const productId = product._id;
    const slug = product.slug;

    await Promise.all([
      Review.deleteMany({ product: productId }),
      Notify.deleteMany({ product: productId }),
      ProductVendor.deleteMany({ product: productId }),
      MallCustomer.updateMany({ wishlist: productId }, { $pull: { wishlist: productId } }),
      Product.deleteOne({ _id: productId }),
    ]);

    pingRevalidate(['products', 'departments', 'home', `product:${slug}`]);
    res.json({ ok: true, removed: true });
  })
);

admin.get(
  '/admin/orders',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    // Placed between these dates (Pakistan days). The stats below follow the same dates.
    const dated = dateMatch(req.query);
    const query = { ...dated };
    if (req.query.status) query.status = String(req.query.status);
    if (req.query.advancePlan === 'any') query['payment.advancePlan'] = { $in: ['25', '50', '100'] };
    else if (req.query.advancePlan) query['payment.advancePlan'] = String(req.query.advancePlan);
    if (req.query.advanceStatus) query['payment.advanceStatus'] = String(req.query.advanceStatus);
    if (req.query.courier) query['shipping.courier'] = String(req.query.courier);
    if (req.query.q) {
      const pattern = new RegExp(escapeRegex(String(req.query.q).trim()), 'i');
      query.$or = [
        { orderNumber: pattern },
        { 'customer.name': pattern },
        { 'customer.phone': pattern },
        { 'customer.email': pattern },
        { 'customer.whatsapp': pattern },
        { 'customer.city': pattern },
        { 'shipping.trackingNumber': pattern },
      ];
    }

    const todayStart = karachiTodayStart();

    const [total, items, statusRows, todayOrders, todayRevenueAgg, allCount, advancePending, advanceRows] =
      await Promise.all([
        MallOrder.countDocuments(query),
        MallOrder.find(query)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit),
        MallOrder.aggregate([{ $match: dated }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
        MallOrder.countDocuments({ createdAt: { $gte: todayStart } }),
        MallOrder.aggregate([
          { $match: { createdAt: { $gte: todayStart }, status: { $ne: 'cancelled' } } },
          { $group: { _id: null, total: { $sum: '$total' } } },
        ]),
        MallOrder.countDocuments(dated),
        MallOrder.countDocuments({ ...dated, 'payment.advanceStatus': 'pending' }),
        MallOrder.aggregate([
          { $match: { ...dated, 'payment.advancePlan': { $in: ['25', '50', '100'] } } },
          {
            $group: {
              _id: '$payment.advancePlan',
              count: { $sum: 1 },
              advanceSum: { $sum: '$payment.advanceAmount' },
              discountSum: { $sum: '$payment.discountAmount' },
            },
          },
        ]),
      ]);

    const byStatus = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0]));
    for (const row of statusRows) {
      if (row._id in byStatus) byStatus[row._id] = row.count;
    }

    const byAdvance = { none: 0, '25': 0, '50': 0, '100': 0 };
    let advanceCollected = 0;
    let discountGiven = 0;
    for (const row of advanceRows) {
      if (row._id in byAdvance) byAdvance[row._id] = row.count;
      advanceCollected += row.advanceSum || 0;
      discountGiven += row.discountSum || 0;
    }

    res.json({
      items: await ordersWithAvatars(items),
      total,
      page,
      pages: Math.ceil(total / limit) || 1,
      stats: {
        all: allCount,
        today: todayOrders,
        todaySales: todayRevenueAgg[0]?.total || 0,
        byStatus,
        byAdvance,
        advancePending,
        advanceCollected,
        discountGiven,
        new: byStatus.new || 0,
        confirmed: byStatus.confirmed || 0,
        packed: byStatus.packed || 0,
        shipped: byStatus.shipped || 0,
        delivered: byStatus.delivered || 0,
        cancelled: byStatus.cancelled || 0,
        returned: byStatus.returned || 0,
        inProgress:
          (byStatus.new || 0) +
          (byStatus.confirmed || 0) +
          (byStatus.packed || 0) +
          (byStatus.shipped || 0),
      },
    });
  })
);

admin.get(
  '/admin/contacts',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    const q = String(req.query.q || '').trim();
    const pattern = q ? new RegExp(escapeRegex(q), 'i') : null;
    const match = {
      $or: [
        { 'customer.whatsapp': { $exists: true, $nin: [null, ''] } },
        { 'customer.phone': { $exists: true, $nin: [null, ''] } },
        { 'customer.email': { $exists: true, $nin: [null, ''] } },
      ],
      // Only people who ordered between these dates.
      ...dateMatch(req.query),
    };
    if (pattern) {
      match.$and = [
        {
          $or: [
            { 'customer.name': pattern },
            { 'customer.phone': pattern },
            { 'customer.whatsapp': pattern },
            { 'customer.email': pattern },
            { 'customer.city': pattern },
            { orderNumber: pattern },
          ],
        },
      ];
    }

    const rows = await MallOrder.aggregate([
      { $match: match },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: {
            $cond: [
              {
                $and: [
                  { $ne: [{ $ifNull: ['$customer.whatsapp', ''] }, ''] },
                ],
              },
              '$customer.whatsapp',
              {
                $cond: [
                  { $ne: [{ $ifNull: ['$customer.phone', ''] }, ''] },
                  '$customer.phone',
                  { $toLower: { $ifNull: ['$customer.email', ''] } },
                ],
              },
            ],
          },
          name: { $first: '$customer.name' },
          phone: { $first: '$customer.phone' },
          whatsapp: { $first: '$customer.whatsapp' },
          email: { $first: '$customer.email' },
          city: { $first: '$customer.city' },
          lastOrderNumber: { $first: '$orderNumber' },
          lastOrderAt: { $first: '$createdAt' },
          orderCount: { $sum: 1 },
        },
      },
      { $match: { _id: { $nin: [null, ''] } } },
      { $sort: { lastOrderAt: -1 } },
      { $limit: 500 },
    ]);

    const items = rows.map((row) => {
      const whatsapp = normalizePhone(row.whatsapp || row.phone || '');
      return {
        id: String(row._id),
        name: row.name || '',
        phone: normalizePhone(row.phone || '') || '',
        whatsapp: whatsapp || '',
        email: String(row.email || '').trim().toLowerCase(),
        city: row.city || '',
        lastOrderNumber: row.lastOrderNumber || '',
        lastOrderAt: row.lastOrderAt,
        orderCount: row.orderCount || 0,
        canWhatsApp: Boolean(whatsapp && /^03\d{9}$/.test(whatsapp)),
      };
    });

    res.json({
      items: await withAvatars(items, (item) => ({ phone: item.phone || item.whatsapp })),
      total: items.length,
      withWhatsApp: items.filter((item) => item.canWhatsApp).length,
      withEmail: items.filter((item) => item.email).length,
    });
  })
);

admin.get(
  '/admin/carts',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const kind = String(req.query.kind || 'abandoned').toLowerCase();
    const abandonCutoff = new Date(Date.now() - ABANDON_AFTER_MS);
    const base = { status: { $ne: 'converted' }, itemCount: { $gt: 0 } };

    let query = { ...base };
    if (kind === 'abandoned') {
      query = { ...base, lastSeenAt: { $lte: abandonCutoff } };
    } else if (kind === 'open') {
      query = { ...base, lastSeenAt: { $gt: abandonCutoff } };
    } else if (kind === 'all') {
      query = { ...base };
    }
    // Last active between these dates (the kind already limits lastSeenAt, so both must hold).
    const seenIn = dateMatch(req.query, 'lastSeenAt');
    if (seenIn.lastSeenAt) query.$and = [...(query.$and || []), seenIn];

    if (req.query.q) {
      const pattern = new RegExp(escapeRegex(String(req.query.q).trim()), 'i');
      query.$and = [
        ...(query.$and || []),
        {
          $or: [
            { 'contact.name': pattern },
            { 'contact.phone': pattern },
            { 'contact.email': pattern },
            { 'items.title': pattern },
            { 'items.slug': pattern },
            { guestId: pattern },
          ],
        },
      ];
    }

    const [total, items, openCount, abandonedCount] = await Promise.all([
      MallCart.countDocuments(query),
      MallCart.find(query)
        .sort({ lastSeenAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      MallCart.countDocuments({ ...base, $and: [{ lastSeenAt: { $gt: abandonCutoff } }, seenIn] }),
      MallCart.countDocuments({ ...base, $and: [{ lastSeenAt: { $lte: abandonCutoff } }, seenIn] }),
    ]);

    res.json({
      items: await presentAdminCarts(items, abandonCutoff),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
      summary: { open: openCount, abandoned: abandonedCount, all: openCount + abandonedCount },
    });
  })
);

admin.delete(
  '/admin/carts/:id',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    const cart = await MallCart.findById(req.params.id);
    if (!cart) throw new HttpError(404, 'Cart not found');
    await MallCart.deleteOne({ _id: cart._id });
    res.json({ ok: true, removed: true, id: String(cart._id) });
  })
);

admin.get(
  '/admin/blocklist',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    // One registered user → one row. Collapse old phone/email duplicates.
    const blockedCustomers = await MallCustomer.find({ blocked: true })
      .select('phone email')
      .lean();
    await Promise.all(blockedCustomers.map((customer) => collapseCustomerContactBlocks(customer)));

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const activeOnly = String(req.query.active || '1') !== '0';
    const query = activeOnly ? { active: true } : {};
    if (req.query.kind) query.kind = String(req.query.kind);
    Object.assign(query, dateMatch(req.query));
    if (req.query.q) {
      const pattern = new RegExp(escapeRegex(String(req.query.q).trim()), 'i');
      query.$or = [{ value: pattern }, { label: pattern }, { reason: pattern }, { visitorId: pattern }];
    }
    const [total, items] = await Promise.all([
      MallBlocklist.countDocuments(query),
      MallBlocklist.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
    ]);
    res.json({
      items: items.map(presentBlock),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
    });
  })
);

admin.post(
  '/admin/blocklist',
  requireMallAdmin,
  writeLimit,
  asyncHandler(async (req, res) => {
    const kind = String(req.body?.kind || '').trim();
    if (!['user', 'guest', 'phone', 'email'].includes(kind)) {
      throw new HttpError(400, 'Block kind must be user, guest, phone, or email.');
    }

    let value = String(req.body?.value || '').trim();
    if (kind === 'phone') value = normalizePhone(value);
    if (kind === 'email') value = normalizeEmail(value);
    if (!value) throw new HttpError(400, 'Block value is required.');

    if (kind === 'user') {
      const customer = await MallCustomer.findById(value);
      if (!customer) throw new HttpError(404, 'Customer not found');
      if (customer.role === 'admin') throw new HttpError(400, 'Admins cannot be blocked.');
      customer.blocked = true;
      await customer.save();
    }

    const reason = String(req.body?.reason || BLACKLIST_MESSAGE).trim().slice(0, 240);
    const label = String(req.body?.label || '').trim().slice(0, 120);
    const visitorId = String(req.body?.visitorId || '').trim().slice(0, 64);

    const block = await upsertBlock({
      kind,
      value,
      visitorId,
      reason: reason || BLACKLIST_MESSAGE,
      label,
      createdBy: req.mallUserId || null,
    });

    if (kind === 'user') {
      const customer = await MallCustomer.findById(value).select('phone email name').lean();
      await collapseCustomerContactBlocks(customer);
    }

    res.status(201).json({ block: presentBlock(block) });
  })
);

admin.delete(
  '/admin/blocklist/:id',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    const block = await MallBlocklist.findById(req.params.id);
    if (!block) throw new HttpError(404, 'Block not found');
    block.active = false;
    await block.save();

    if (block.kind === 'user') {
      await MallCustomer.updateOne({ _id: block.value }, { $set: { blocked: false } });
    }

    res.json({ ok: true, block: presentBlock(block) });
  })
);

admin.post(
  '/admin/customers/:id/block',
  requireMallAdmin,
  writeLimit,
  asyncHandler(async (req, res) => {
    const customer = await MallCustomer.findById(req.params.id);
    if (!customer) throw new HttpError(404, 'Customer not found');
    if (customer.role === 'admin') throw new HttpError(400, 'Admins cannot be blocked.');

    const reason = String(req.body?.reason || BLACKLIST_MESSAGE).trim().slice(0, 240);
    customer.blocked = true;
    await customer.save();

    const label = customer.name || customer.email || customer.phone || String(customer._id);
    const block = await upsertBlock({
      kind: 'user',
      value: String(customer._id),
      reason,
      label,
      createdBy: req.mallUserId || null,
    });
    await collapseCustomerContactBlocks(customer);

    res.json({
      customer: presentAdminCustomer(customer),
      blocks: block ? [presentBlock(block)] : [],
    });
  })
);

admin.post(
  '/admin/customers/:id/unblock',
  requireMallAdmin,
  writeLimit,
  asyncHandler(async (req, res) => {
    const customer = await MallCustomer.findById(req.params.id);
    if (!customer) throw new HttpError(404, 'Customer not found');

    customer.blocked = false;
    await customer.save();

    await deactivateBlocks({ kind: 'user', value: String(customer._id) });
    if (customer.phone) {
      await deactivateBlocks({ kind: 'phone', value: normalizePhone(customer.phone) });
    }
    if (customer.email) {
      await deactivateBlocks({ kind: 'email', value: normalizeEmail(customer.email) });
    }

    res.json({ customer: presentAdminCustomer(customer), ok: true });
  })
);

admin.post(
  '/admin/carts/:id/block',
  requireMallAdmin,
  writeLimit,
  asyncHandler(async (req, res) => {
    const cart = await MallCart.findById(req.params.id);
    if (!cart) throw new HttpError(404, 'Cart not found');

    const reason = String(req.body?.reason || BLACKLIST_MESSAGE).trim().slice(0, 240);
    const label =
      cart.contact?.name ||
      cart.contact?.phone ||
      cart.contact?.email ||
      cart.guestId ||
      String(cart._id);

    const blocks = [];

    if (cart.user) {
      const customer = await MallCustomer.findById(cart.user);
      if (customer && customer.role !== 'admin') {
        customer.blocked = true;
        await customer.save();
        blocks.push(
          await upsertBlock({
            kind: 'user',
            value: String(customer._id),
            reason,
            label,
            createdBy: req.mallUserId || null,
          })
        );
        await collapseCustomerContactBlocks(customer);
      }
    } else {
      // Guest-only: keep guest + contact signals (no registered account to hang blocked on).
      if (cart.guestId) {
        blocks.push(
          await upsertBlock({
            kind: 'guest',
            value: cart.guestId,
            reason,
            label,
            createdBy: req.mallUserId || null,
          })
        );
      }
      if (cart.contact?.phone) {
        blocks.push(
          await upsertBlock({
            kind: 'phone',
            value: normalizePhone(cart.contact.phone),
            reason,
            label,
            createdBy: req.mallUserId || null,
          })
        );
      }
      if (cart.contact?.email) {
        blocks.push(
          await upsertBlock({
            kind: 'email',
            value: normalizeEmail(cart.contact.email),
            reason,
            label,
            createdBy: req.mallUserId || null,
          })
        );
      }
    }

    if (!blocks.filter(Boolean).length) {
      throw new HttpError(400, 'This cart has no guest id, user, phone, or email to block.');
    }

    res.json({ ok: true, blocks: blocks.filter(Boolean).map(presentBlock) });
  })
);

admin.patch(
  '/admin/orders/:id',
  requireMallAdmin,
  validate(orderStatusSchema),
  asyncHandler(async (req, res) => {
    const order = await MallOrder.findById(req.params.id);
    if (!order) throw new HttpError(404, 'Order not found');
    const previousStatus = order.status;
    if (req.body.status) order.status = req.body.status;
    // Cancelled or returned: the customer gets their game credits back (once).
    if (['cancelled', 'returned'].includes(order.status)) await refundOrderCredits(order);
    if (req.body.paymentStatus) {
      order.payment = order.payment || {};
      order.payment.status = req.body.paymentStatus;
      if (req.body.paymentStatus === 'paid' && order.payment.advancePlan && order.payment.advancePlan !== 'none') {
        order.payment.advanceStatus = 'verified';
      }
    }
    if (req.body.advanceStatus) {
      order.payment = order.payment || {};
      order.payment.advanceStatus = req.body.advanceStatus;
      if (req.body.advanceStatus === 'verified' && order.payment.advancePercent === 100) {
        order.payment.status = 'paid';
      } else if (req.body.advanceStatus === 'verified' && order.payment.advancePercent > 0) {
        order.payment.status = 'partial';
      } else if (req.body.advanceStatus === 'rejected') {
        order.payment.status = 'pending';
      }
    }
    if (req.body.trackingNumber != null || req.body.courier != null) {
      order.shipping = order.shipping || {};
      const number = req.body.trackingNumber ?? order.shipping.trackingNumber ?? '';
      const courier = req.body.courier ?? order.shipping.courier ?? '';
      if (number !== (order.shipping.trackingNumber || '') || courier !== (order.shipping.courier || '')) {
        assertCourierEditable(order);
        order.shipping.trackingNumber = number;
        order.shipping.courier = courier;
        // Another parcel now: forget the old one's journey.
        const previous = order.shipping.postex?.previous || [];
        order.set('shipping.postex', previous.length ? { previous } : undefined);
      }
    }
    // Money module: remember when the parcel left, arrived, and when online money was confirmed.
    order.shipping = order.shipping || {};
    if (order.status === 'shipped' && !order.shipping.shippedAt) order.shipping.shippedAt = new Date();
    if (order.status === 'delivered') {
      if (!order.shipping.shippedAt) order.shipping.shippedAt = new Date();
      if (!order.shipping.deliveredAt) order.shipping.deliveredAt = new Date();
    }
    if (
      order.payment &&
      order.payment.method !== 'cod' &&
      !order.payment.receivedAt &&
      (order.payment.advanceStatus === 'verified' || order.payment.status === 'paid')
    ) {
      order.payment.receivedAt = new Date();
    }
    await order.save();
    // Returning-customer reward: delivered earns 10% off the next order; cancel / return gives back the one used.
    await syncLoyaltyForOrder(order, previousStatus).catch((error) => {
      console.error('[loyalty] could not update rewards for', order.orderNumber, error.message);
    });
    bumpOrdersRevision().catch((error) => {
      console.error('Orders revision bump failed', error.message);
    });
    res.json({ order: await orderWithAvatar(order) });
  })
);

/** Admin → Rewards: returning-customer rewards given, waiting, used, and what they brought in. */
admin.get(
  '/admin/loyalty',
  requireMallAdmin,
  asyncHandler(async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    const report = await loyaltyReport();
    report.rewards = await withAvatars(report.rewards, (row) => ({ phone: row.phone }));
    res.json(report);
  })
);

admin.get(
  '/admin/customers',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const query = {};
    if (req.query.role) query.role = String(req.query.role);
    // Did they prove their email (code or Google)?
    if (req.query.verified === 'yes') query.$and = [{ $or: [{ emailStatus: 'verified' }, { googleId: { $gt: '' } }] }];
    if (req.query.verified === 'no') Object.assign(query, { emailStatus: { $ne: 'verified' }, googleId: null, role: { $ne: 'admin' } });
    // Joined between these dates.
    Object.assign(query, dateMatch(req.query));
    if (req.query.q) {
      const pattern = new RegExp(escapeRegex(String(req.query.q).trim()), 'i');
      query.$or = [{ name: pattern }, { email: pattern }, { phone: pattern }];
    }

    const todayKey = karachiDayKey();
    const todayStart = karachiTodayStart();

    const [total, items, customerCount, adminCount, newToday, visitsToday, signedInVisitsToday] =
      await Promise.all([
        MallCustomer.countDocuments(query),
        MallCustomer.aggregate([
          { $match: query },
          {
            $addFields: {
              adminFirst: { $cond: [{ $eq: ['$role', 'admin'] }, 0, 1] },
            },
          },
          { $sort: { adminFirst: 1, createdAt: -1 } },
          { $skip: (page - 1) * limit },
          { $limit: limit },
          {
            $lookup: {
              from: 'mallorders',
              let: { customerId: '$_id', phone: '$phone' },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $or: [
                        { $eq: ['$user', '$$customerId'] },
                        {
                          $and: [
                            { $ne: ['$$phone', null] },
                            { $ne: ['$$phone', ''] },
                            { $eq: ['$customer.phone', '$$phone'] },
                          ],
                        },
                      ],
                    },
                  },
                },
                {
                  $group: {
                    _id: null,
                    orderCount: { $sum: 1 },
                    cancelledCount: {
                      $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] },
                    },
                  },
                },
              ],
              as: 'orderStats',
            },
          },
          {
            $addFields: {
              orderCount: { $ifNull: [{ $arrayElemAt: ['$orderStats.orderCount', 0] }, 0] },
              cancelledCount: { $ifNull: [{ $arrayElemAt: ['$orderStats.cancelledCount', 0] }, 0] },
            },
          },
          {
            $project: {
              name: 1,
              email: 1,
              phone: 1,
              role: 1,
              blocked: 1,
              emailStatus: 1,
              googleId: 1,
              wishlist: 1,
              createdAt: 1,
              updatedAt: 1,
              orderCount: 1,
              cancelledCount: 1,
              hasAvatar: { $gt: [{ $strLenCP: { $ifNull: ['$avatar', ''] } }, 0] },
            },
          },
        ]),
        MallCustomer.countDocuments({ role: { $ne: 'admin' } }),
        MallCustomer.countDocuments({ role: 'admin' }),
        MallCustomer.countDocuments({ role: { $ne: 'admin' }, createdAt: { $gte: todayStart } }),
        MallVisit.countDocuments({ day: todayKey }),
        MallVisit.countDocuments({ day: todayKey, userId: { $ne: null } }),
      ]);

    res.json({
      items: items.map(presentAdminCustomer),
      total,
      page,
      pages: Math.ceil(total / limit) || 1,
      stats: {
        customerCount,
        adminCount,
        newToday,
        visitsToday,
        signedInVisitsToday,
      },
    });
  })
);

/** Admin → Users → one user: visits, activity, game credits, rewards, wishlist, carts and chats (read only). */
admin.get(
  '/admin/customers/:id/profile',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Customer not found');
    const customer = await MallCustomer.findById(req.params.id).select('-avatar').lean();
    if (!customer) throw new HttpError(404, 'Customer not found');
    res.set('Cache-Control', 'no-store');
    res.json(await customerProfile(customer));
  })
);

/** A customer's profile photo, for <img> tags in the admin panel (lists carry only this link). */
admin.get(
  '/admin/customers/:id/avatar',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'No photo');
    const customer = await MallCustomer.findById(req.params.id).select('avatar').lean();
    const photo = decodeAvatar(customer?.avatar);
    if (!photo) throw new HttpError(404, 'No photo');
    res.set('Cache-Control', 'private, max-age=604800');
    if (photo.redirect) return res.redirect(302, photo.redirect);
    res.set('Content-Type', photo.type);
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Content-Security-Policy', "default-src 'none'");
    return res.send(photo.body);
  })
);

admin.get(
  '/admin/customers/:id',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    const customer = await MallCustomer.findById(req.params.id);
    if (!customer) throw new HttpError(404, 'Customer not found');

    const match = customerOrderQuery(customer);

    // Link guest checkouts on the same phone to this account for admin history.
    if (customer.phone) {
      await MallOrder.updateMany(
        {
          'customer.phone': customer.phone,
          $or: [{ user: null }, { user: { $exists: false } }],
        },
        { $set: { user: customer._id } }
      );
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const status = req.query.status ? String(req.query.status) : '';
    const listQuery = status ? { ...match, status } : match;

    const [total, orders, byStatus, salesByDay, cancelledOrders, revenueRows] = await Promise.all([
      MallOrder.countDocuments(listQuery),
      MallOrder.find(listQuery)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      MallOrder.aggregate([{ $match: match }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      MallOrder.aggregate([
        { $match: match },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            orders: { $sum: 1 },
            cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
            revenue: {
              $sum: {
                $cond: [{ $eq: ['$status', 'delivered'] }, '$total', 0],
              },
            },
          },
        },
        { $sort: { _id: 1 } },
        { $limit: 60 },
      ]),
      MallOrder.find({ ...match, status: 'cancelled' }).sort({ createdAt: -1 }).limit(20),
      MallOrder.aggregate([
        { $match: match },
        {
          $group: {
            _id: null,
            orderCount: { $sum: 1 },
            cancelledCount: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
            deliveredCount: { $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, 1, 0] } },
            returnedCount: { $sum: { $cond: [{ $eq: ['$status', 'returned'] }, 1, 0] } },
            revenue: {
              $sum: {
                $cond: [{ $eq: ['$status', 'delivered'] }, '$total', 0],
              },
            },
          },
        },
      ]),
    ]);

    const statusMap = Object.fromEntries(ORDER_STATUSES.map((item) => [item, 0]));
    for (const row of byStatus) {
      if (row._id in statusMap) statusMap[row._id] = row.count;
    }

    const totals = revenueRows[0] || {
      orderCount: 0,
      cancelledCount: 0,
      deliveredCount: 0,
      returnedCount: 0,
      revenue: 0,
    };

    res.json({
      customer: presentAdminCustomer({
        ...customer.toObject(),
        orderCount: totals.orderCount,
        cancelledCount: totals.cancelledCount,
      }),
      summary: {
        orderCount: totals.orderCount,
        cancelledCount: totals.cancelledCount,
        deliveredCount: totals.deliveredCount,
        returnedCount: totals.returnedCount,
        revenue: totals.revenue,
        avgOrderValue: totals.deliveredCount
          ? Math.round(totals.revenue / totals.deliveredCount)
          : 0,
      },
      ordersByStatus: ORDER_STATUSES.map((statusName) => ({
        status: statusName,
        count: statusMap[statusName] || 0,
      })),
      salesByDay: salesByDay.map((row) => ({
        date: row._id,
        orders: row.orders,
        cancelled: row.cancelled,
        revenue: row.revenue,
      })),
      cancelledOrders: cancelledOrders.map(presentAdminOrder),
      orders: {
        items: orders.map(presentAdminOrder),
        total,
        page,
        pages: Math.ceil(total / limit) || 1,
      },
    });
  })
);

admin.patch(
  '/admin/customers/:id',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    const customer = await MallCustomer.findById(req.params.id);
    if (!customer) throw new HttpError(404, 'Customer not found');
    if (customer.role === 'admin') throw new HttpError(403, 'The admin account cannot be edited.');
    if (req.body.role != null && req.body.role !== customer.role) {
      throw new HttpError(400, 'Roles cannot be changed.');
    }
    if (req.body.name != null) customer.name = String(req.body.name).trim();
    await customer.save();
    res.json({ customer: presentAdminCustomer(customer) });
  })
);

admin.get(
  '/admin/catalog-options',
  requireMallAdmin,
  asyncHandler(async (_req, res) => {
    const [departments, categories] = await Promise.all([
      Department.find({}).sort({ order: 1, name: 1 }),
      Category.find({}).sort({ order: 1, name: 1 }).populate('department', 'name slug'),
    ]);
    const flat = categories.map((item) => ({
      ...presentCategory(item),
      departmentId: item.department?._id ? String(item.department._id) : String(item.department || ''),
      departmentSlug: item.department?.slug || '',
      parentId: item.parent ? String(item.parent) : null,
    }));
    res.json({
      departments: departments.map((item) => presentDepartment(item)),
      categories: flat,
      categoryTree: nestCategories(categories),
      audiences: AUDIENCES,
      ageBands: AGE_BANDS,
      orderStatuses: ORDER_STATUSES,
    });
  })
);

admin.get(
  '/admin/settings/banner',
  requireMallAdmin,
  asyncHandler(async (_req, res) => {
    res.json({ banner: await loadSaleBanner() });
  })
);

admin.put(
  '/admin/settings/banner',
  requireMallAdmin,
  validate(saleBannerSchema),
  asyncHandler(async (req, res) => {
    const next = { ...DEFAULT_SALE_BANNER, ...req.body };
    await MallSetting.findOneAndUpdate({ key: 'saleBanner' }, { value: next }, { upsert: true });
    pingRevalidate(['home']);
    res.json({ banner: next });
  })
);

admin.get(
  '/admin/settings/hero',
  requireMallAdmin,
  asyncHandler(async (_req, res) => {
    res.json({ slides: await loadHeroSlides() });
  })
);

admin.put(
  '/admin/settings/hero',
  requireMallAdmin,
  validate(heroSlidesSchema),
  asyncHandler(async (req, res) => {
    const slides = await saveHeroSlides(req.body.slides);
    pingRevalidate(['home']);
    res.json({ slides });
  })
);

admin.get(
  '/admin/settings/shipping',
  requireMallAdmin,
  asyncHandler(async (_req, res) => {
    res.json({ shipping: await loadShippingSettings() });
  })
);

admin.put(
  '/admin/settings/shipping',
  requireMallAdmin,
  validate(shippingSettingsSchema),
  asyncHandler(async (req, res) => {
    const shipping = await saveShippingSettings(req.body);
    pingRevalidate(['home', 'products']);
    res.json({ shipping });
  })
);

admin.get(
  '/admin/settings/pricing',
  requireMallAdmin,
  asyncHandler(async (_req, res) => {
    res.json(await loadPricingSettings());
  })
);

admin.put(
  '/admin/settings/pricing',
  requireMallAdmin,
  validate(pricingSettingsSchema),
  asyncHandler(async (req, res) => {
    res.json(await savePricingSettings(req.body));
  })
);

admin.post(
  '/admin/pricing/calculate',
  requireMallAdmin,
  validate(pricingCalculateSchema),
  asyncHandler(async (req, res) => {
    const saved = await loadPricingSettings();
    const settings = req.body.settings
      ? normalizePricingSettings({ ...saved.settings, ...req.body.settings })
      : saved.settings;
    const error = pricingSettingsError(settings);
    if (error) throw new HttpError(400, error);
    res.json({ result: calculatePricing(req.body, settings) });
  })
);

admin.get(
  '/admin/pricing/summary',
  requireMallAdmin,
  asyncHandler(async (_req, res) => {
    res.json(await pricingSummary());
  })
);

admin.get(
  '/admin/settings/home',
  requireMallAdmin,
  asyncHandler(async (_req, res) => {
    const doc = await MallSetting.findOne({ key: 'home' }).lean();
    res.json({ home: doc?.value || {} });
  })
);

admin.put(
  '/admin/settings/home',
  requireMallAdmin,
  validate(homeSchema),
  asyncHandler(async (req, res) => {
    await MallSetting.findOneAndUpdate({ key: 'home' }, { value: req.body }, { upsert: true });
    pingRevalidate(['home']);
    const doc = await MallSetting.findOne({ key: 'home' }).lean();
    res.json({ home: doc?.value || {} });
  })
);

admin.post(
  '/admin/departments',
  requireMallAdmin,
  validate(departmentSchema),
  asyncHandler(async (req, res) => {
    const slug = assertSlug(req.body.slug);
    const department = await Department.create({ ...req.body, slug, themeKey: req.body.themeKey || slug });
    pingRevalidate(['departments', 'home']);
    res.status(201).json({ department: presentDepartment(department) });
  })
);

/**
 * Save a new order for sibling categories (drag and drop in admin).
 * Body: { ids: [...] } — every id must share the same department and parent.
 */
admin.post(
  '/admin/categories/reorder',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : [];
    if (!ids.length || ids.length > 500 || new Set(ids).size !== ids.length) {
      throw new HttpError(400, 'Send the category ids in their new order.');
    }
    const found = await Category.find({ _id: { $in: ids } }).select('_id department parent');
    if (found.length !== ids.length) throw new HttpError(400, 'Some categories were not found. Reload and try again.');
    const groupKey = (item) => `${item.department}:${item.parent || ''}`;
    if (new Set(found.map(groupKey)).size !== 1) {
      throw new HttpError(400, 'Only categories in the same department and level can be reordered together.');
    }
    await Category.bulkWrite(
      ids.map((id, index) => ({ updateOne: { filter: { _id: id }, update: { $set: { order: (index + 1) * 10 } } } }))
    );
    pingRevalidate(['departments', 'home', 'products']);
    res.json({ ok: true, order: ids.map((id, index) => ({ id, order: (index + 1) * 10 })) });
  })
);

admin.get(
  '/admin/categories',
  requireMallAdmin,
  asyncHandler(async (_req, res) => {
    const categories = await Category.find({})
      .sort({ order: 1, name: 1 })
      .populate('department', 'name slug')
      .populate('parent', 'name slug');
    res.json({
      categories: categories.map((item) => ({
        ...presentCategory(item),
        departmentId: item.department?._id ? String(item.department._id) : String(item.department || ''),
        departmentSlug: item.department?.slug || '',
        departmentName: item.department?.name || '',
        parentId: item.parent?._id ? String(item.parent._id) : item.parent ? String(item.parent) : null,
        parentName: item.parent?.name || '',
      })),
      tree: nestCategories(categories),
    });
  })
);

admin.post(
  '/admin/categories',
  requireMallAdmin,
  validate(categorySchema),
  asyncHandler(async (req, res) => {
    const slug = assertSlug(req.body.slug);
    const department = await Department.findById(req.body.departmentId);
    if (!department) throw new HttpError(400, 'Department not found');
    let parent = null;
    if (req.body.parentId) {
      parent = await Category.findById(req.body.parentId);
      if (!parent) throw new HttpError(400, 'Parent category not found');
      if (parent.parent) throw new HttpError(400, 'Subcategories cannot have their own subcategories.');
      if (String(parent.department) !== String(department._id)) {
        throw new HttpError(400, 'Parent category must belong to the same department.');
      }
    }
    const clash = await Category.findOne({ department: department._id, slug }).select('_id');
    if (clash) throw new HttpError(400, 'A category with this slug already exists in the department.');
    // No order sent (admin sets it by drag and drop): place the new category last among its siblings.
    let order = req.body.order;
    if (order == null) {
      const last = await Category.findOne({ department: department._id, parent: parent?._id || null })
        .sort({ order: -1 })
        .select('order')
        .lean();
      order = (last?.order || 0) + 10;
    }
    const category = await Category.create({
      name: req.body.name,
      slug,
      department: department._id,
      parent: parent?._id || null,
      emoji: req.body.emoji || '',
      image: req.body.image,
      color: req.body.color,
      order,
      active: req.body.active !== false,
      rule: req.body.rule,
      filters: req.body.filters,
      seo: req.body.seo,
    });
    pingRevalidate(['departments', 'home', 'products']);
    res.status(201).json({
      category: {
        ...presentCategory(category),
        departmentId: String(department._id),
        parentId: parent ? String(parent._id) : null,
      },
    });
  })
);

admin.patch(
  '/admin/categories/:id',
  requireMallAdmin,
  validate(categorySchema.partial()),
  asyncHandler(async (req, res) => {
    const category = await Category.findById(req.params.id);
    if (!category) throw new HttpError(404, 'Category not found');
    const body = { ...req.body };
    if (body.slug) {
      body.slug = assertSlug(body.slug);
      const clash = await Category.findOne({
        department: body.departmentId || category.department,
        slug: body.slug,
        _id: { $ne: category._id },
      }).select('_id');
      if (clash) throw new HttpError(400, 'A category with this slug already exists in the department.');
    }
    if (body.departmentId) {
      const department = await Department.findById(body.departmentId);
      if (!department) throw new HttpError(400, 'Department not found');
      body.department = department._id;
      delete body.departmentId;
    }
    if (body.parentId !== undefined) {
      if (!body.parentId) {
        body.parent = null;
      } else {
        if (String(body.parentId) === String(category._id)) {
          throw new HttpError(400, 'A category cannot be its own parent.');
        }
        const parent = await Category.findById(body.parentId);
        if (!parent) throw new HttpError(400, 'Parent category not found');
        if (parent.parent) throw new HttpError(400, 'Subcategories cannot have their own subcategories.');
        const deptId = body.department || category.department;
        if (String(parent.department) !== String(deptId)) {
          throw new HttpError(400, 'Parent category must belong to the same department.');
        }
        const childCount = await Category.countDocuments({ parent: category._id });
        if (childCount > 0) throw new HttpError(400, 'Move or remove subcategories before nesting this category.');
        body.parent = parent._id;
      }
      delete body.parentId;
    }
    Object.assign(category, body);
    await category.save();
    pingRevalidate(['departments', 'home', 'products']);
    const full = await Category.findById(category._id).populate('department', 'name slug').populate('parent', 'name slug');
    res.json({
      category: {
        ...presentCategory(full),
        departmentId: full.department?._id ? String(full.department._id) : String(full.department || ''),
        parentId: full.parent?._id ? String(full.parent._id) : null,
      },
    });
  })
);

admin.delete(
  '/admin/categories/:id',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    const category = await Category.findById(req.params.id);
    if (!category) throw new HttpError(404, 'Category not found');
    const [childCount, productCount] = await Promise.all([
      Category.countDocuments({ parent: category._id }),
      Product.countDocuments({ $or: [{ category: category._id }, { categoryParent: category._id }] }),
    ]);
    if (childCount > 0) throw new HttpError(400, 'Delete or reassign subcategories first.');
    if (productCount > 0) throw new HttpError(400, 'Reassign products in this category before deleting it.');
    await Category.deleteOne({ _id: category._id });
    // Products only "also shown" here keep their main category, so just drop the link.
    await Product.updateMany({ extraCategories: category._id }, { $pull: { extraCategories: category._id } });
    pingRevalidate(['departments', 'home', 'products']);
    res.json({ ok: true, removed: true });
  })
);

admin.get(
  '/admin/support/revision',
  requireMallAdmin,
  asyncHandler(async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(await readSupportRevision());
  })
);

admin.get(
  '/admin/support/threads',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const query = {};
    if (req.query.status === 'open' || req.query.status === 'closed') query.status = req.query.status;
    // Chats with a message between these dates.
    Object.assign(query, dateMatch(req.query, 'lastMessageAt'));
    if (req.query.q) {
      const pattern = new RegExp(escapeRegex(String(req.query.q).trim()), 'i');
      query.$or = [{ name: pattern }, { phone: pattern }, { lastPreview: pattern }];
    }
    const [total, items] = await Promise.all([
      SupportThread.countDocuments(query),
      SupportThread.find(query)
        .sort({ lastMessageAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
    ]);
    const unread = await SupportThread.aggregate([
      { $group: { _id: null, count: { $sum: '$unreadAdmin' } } },
    ]);
    res.set('Cache-Control', 'no-store');
    res.json({
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
      unreadTotal: unread[0]?.count || 0,
      items: await threadsWithAvatars(items),
    });
  })
);

admin.get(
  '/admin/support/threads/:id',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    const thread = await SupportThread.findById(req.params.id);
    if (!thread) throw new HttpError(404, 'Conversation not found');
    if (thread.unreadAdmin) {
      thread.unreadAdmin = 0;
      await thread.save();
    }
    const messages = await SupportMessage.find({ thread: thread._id }).sort({ createdAt: 1 }).limit(300);
    res.set('Cache-Control', 'no-store');
    res.json({ thread: await threadWithAvatar(thread), messages: messages.map(presentMessage) });
  })
);

admin.post(
  '/admin/support/threads/:id/reply',
  requireMallAdmin,
  writeLimit,
  validate(supportReplySchema),
  asyncHandler(async (req, res) => {
    const thread = await SupportThread.findById(req.params.id);
    if (!thread) throw new HttpError(404, 'Conversation not found');
    const message = await appendMessage(thread, { from: 'admin', body: req.body.body });
    res.status(201).json({ thread: await threadWithAvatar(thread), message: presentMessage(message) });
  })
);

admin.patch(
  '/admin/support/threads/:id',
  requireMallAdmin,
  validate(supportAdminStatusSchema),
  asyncHandler(async (req, res) => {
    const thread = await SupportThread.findById(req.params.id);
    if (!thread) throw new HttpError(404, 'Conversation not found');
    if (req.body.status) thread.status = req.body.status;
    if (req.body.markRead) thread.unreadAdmin = 0;
    await thread.save();
    res.json({ thread: await threadWithAvatar(thread) });
  })
);

export default admin;
