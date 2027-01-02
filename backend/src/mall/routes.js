import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { validate } from '../middleware/validate.js';
import { Department } from './models/Department.js';
import { Category } from './models/Category.js';
import { Product } from './models/Product.js';
import { MallOrder } from './models/MallOrder.js';
import { MallCustomer } from './models/MallCustomer.js';
import { MallSetting } from './models/Setting.js';
import { Notify } from './models/Notify.js';
import { Review } from './models/Review.js';
import { presentReview, refreshProductRating, storeReviewsPage } from './lib/reviews.js';
import { presentCategory, presentDepartment, presentOrder, presentProduct } from './lib/present.js';
import { categoryProductScope, nestCategories } from './lib/categoryTree.js';
import { ON_SALE, audienceMatch, categoriesMatch, effectiveRule } from './lib/categoryRules.js';
import { pingRevalidate } from './lib/revalidate.js';
import { readStoreRevisions } from './lib/catalogRevision.js';
import { isPkMobile, normalizePhone } from './lib/phone.js';
import { loadShippingSettings, shippingFee } from './lib/shipping.js';
import { computeAdvancePricing, listAdvanceQuotes, normalizeAdvancePlan } from './lib/advancePricing.js';
import { AGE_BANDS, AUDIENCES, RESERVED_SLUGS, SORTS, paymentAccounts } from './constants.js';
import { resolvePriceFilter } from './lib/budgets.js';
import { savePaymentReceipt } from './lib/receipt.js';
import {
  cancelSpend,
  creditBalance,
  finishRun,
  loadRewardSettings,
  rewardSummary,
  spendCredits,
  startRun,
  usableCredits,
} from './lib/rewards.js';
import { RewardEntry } from './models/RewardEntry.js';
import {
  gameFinishSchema,
  gameStartSchema,
  codeSchema,
  forgotSchema,
  resendSchema,
  resetSchema,
  loginSchema,
  orderSchema,
  notifySchema,
  profileUpdateSchema,
  quoteSchema,
  registerSchema,
  reviewSchema,
  supportReplySchema,
  supportStartSchema,
  wishlistSchema,
} from './validators.js';
import { SupportThread } from './models/SupportThread.js';
import { SupportMessage } from './models/SupportMessage.js';
import { MallVisit } from './models/MallVisit.js';
import { MallCart } from './models/MallCart.js';
import { GameRun } from './models/GameRun.js';
import { MallEvent } from './models/MallEvent.js';
import { karachiDayKey, newTrackingId } from './lib/analyticsDay.js';
import { refreshForShopper } from './lib/postex.js';
import { linkVisitor, logServerEvent, looksLikeBot, saveEvents } from './lib/tracking.js';
import { verifyGoogleCredential } from './lib/googleAuth.js';
import { CodeNotSent, assertCanEmail, requestCode, resendCode, useCode } from './lib/emailCodes.js';
import {
  findUsableReward,
  loyaltyAmountFor,
  presentLoyalty,
  releaseReward,
  reserveReward,
  rewardEarnedBy,
} from './lib/loyalty.js';
import { MallLoyaltyReward } from './models/MallLoyaltyReward.js';
import { isValidResumeToken, newResumeToken } from './lib/cartResume.js';
import {
  appendMessage,
  newPublicId,
  presentMessage,
  presentThread,
} from './lib/support.js';
import {
  clearMallCookie,
  optionalMallAuth,
  requireMallAuth,
  setMallCookie,
  signMallToken,
} from './middleware/mallAuth.js';
import {
  assertNotBlocked,
  checkAccessStatus,
  BLACKLIST_MESSAGE,
} from './lib/blocklist.js';
import { shopperKey } from './lib/shopperKey.js';

const mall = Router();

// Each shopper has their own count (see shopperKey). Orders and sign-ins are counted apart, so a run of
// wrong passwords on a shared mobile network never blocks an order.
const perShopper = (limit) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    keyGenerator: shopperKey,
    message: { error: 'Too many tries. Please wait a few minutes and try again.' },
  });
const writeLimit = perShopper(40);
const orderLimit = perShopper(60);
const signInLimit = perShopper(40);
/** Asking for an emailed code, and typing one in. */
const sendCodeLimit = perShopper(20);
const checkCodeLimit = perShopper(40);
const trackLimit = perShopper(60);
const analyticsLimit = perShopper(300);
// Keyed by the visitor cookie: people on one mobile network can share an address.
const eventsLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  keyGenerator: (req) => String(req.cookies?.mall_vid || shopperKey(req)),
  validate: false,
});
const resumeLimit = perShopper(40);
/** Game rounds: plenty for real play, too few for a script. */
const gameLimit = perShopper(90);

const VISITOR_COOKIE = 'mall_vid';
const GUEST_CART_COOKIE = 'mall_gid';
const TRACKING_COOKIE_MS = 400 * 24 * 60 * 60 * 1000;

function setTrackingCookie(res, name, value) {
  res.cookie(name, value, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: TRACKING_COOKIE_MS,
    path: '/',
  });
}

function normalizeCartItems(raw = []) {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 40)
    .map((item) => ({
      productId: String(item.productId || '').slice(0, 64),
      title: String(item.title || '').slice(0, 160),
      slug: String(item.slug || '').slice(0, 120),
      href: String(item.href || '').slice(0, 200),
      image: String(item.image || '').slice(0, 500),
      qty: Math.min(20, Math.max(1, Number(item.qty) || 1)),
    }))
    .filter((item) => item.productId);
}

function cartItemCount(items) {
  return items.reduce((sum, item) => sum + (item.qty || 0), 0);
}

async function markCartConverted({ guestId, userId, orderId }) {
  const filter = { status: { $ne: 'converted' } };
  if (userId) filter.$or = [{ user: userId }, ...(guestId ? [{ guestId }] : [])];
  else if (guestId) filter.guestId = guestId;
  else return;

  await MallCart.updateMany(filter, {
    $set: {
      status: 'converted',
      convertedOrderId: orderId,
      itemCount: 0,
      items: [],
      lastSeenAt: new Date(),
    },
  });
}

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

const HERO_TITLE = 'Toys + décor. Full masti.';
const HERO_TEXT =
  'Bacchon ke toys aur ghar ka décor — dono ek jagah. Bas teen taps, asaan shopping.';

/** StoreHome owns product rails; keep hero/trust and drop legacy filter blocks. */
function normalizeHomeSections(sections = []) {
  return sections
    .filter((section) => section && section.active !== false)
    .filter((section) => !['categories', 'audience', 'age', 'budget', 'finder'].includes(section.type))
    .sort((a, b) => (a.order || 0) - (b.order || 0));
}

function normalizeHomeNav(nav = []) {
  const next = (Array.isArray(nav) ? nav : []).map((item) => {
    const label = String(item.label || '').toLowerCase();
    if (label === 'home' || item.href === '/') {
      return { ...item, label: 'Home', href: '/', kind: 'home', soon: false };
    }
    if (label.includes('decor') || label.includes('décor')) {
      return { ...item, href: '/decor', soon: false, kind: 'department' };
    }
    return item;
  });
  if (!next.some((item) => String(item.href || '') === '/' || String(item.label || '').toLowerCase() === 'home')) {
    next.unshift({ label: 'Home', href: '/', kind: 'home' });
  } else {
    const homeIndex = next.findIndex(
      (item) => String(item.href || '') === '/' || String(item.label || '').toLowerCase() === 'home'
    );
    if (homeIndex > 0) {
      const [home] = next.splice(homeIndex, 1);
      next.unshift(home);
    }
  }
  if (!next.some((item) => String(item.href || '').includes('/decor'))) {
    const toysIndex = next.findIndex((item) => String(item.href || '').includes('/toys'));
    next.splice(toysIndex >= 0 ? toysIndex + 1 : 1, 0, {
      label: 'Decor',
      href: '/decor',
      kind: 'department',
    });
  }
  return next;
}

function publicWhatsapp(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  const stale = new Set(['', '03044471631', '3044471631', '923044471631']);
  if (stale.has(digits)) return '03234008282';
  return String(raw).trim() || '03234008282';
}

async function loadHome() {
  const doc = await MallSetting.findOne({ key: 'home' }).lean();
  const value = doc?.value || {};
  const raw = Array.isArray(value.sections) ? [...value.sections] : [];
  const sections = normalizeHomeSections(raw);
  return {
    announcement: value.announcement || '',
    whatsapp: publicWhatsapp(value.whatsapp),
    nav: normalizeHomeNav(value.nav || []),
    sections: sections.map((section) => {
      if (section.type !== 'hero') return section;
      return {
        ...section,
        title: HERO_TITLE,
        config: { ...(section.config || {}), text: HERO_TEXT },
      };
    }),
  };
}

async function nextOrderNumber() {
  const doc = await MallSetting.findOneAndUpdate(
    { key: 'orderSeq' },
    { $inc: { 'value.n': 1 } },
    { upsert: true, new: true }
  );
  return `MM-${240000 + (doc.value?.n || 1)}`;
}

mall.get(
  '/departments',
  asyncHandler(async (req, res) => {
    const departments = await Department.find({ active: true }).sort({ order: 1, name: 1 });
    const withCategories = req.query.withCategories === '1';
    if (!withCategories) {
      return res.json({ departments: departments.map((item) => presentDepartment(item)) });
    }
    const ids = departments.map((item) => item._id);
    const categories = await Category.find({ department: { $in: ids }, active: true }).sort({ order: 1, name: 1 });
    const grouped = new Map();
    for (const category of categories) {
      const key = String(category.department);
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(category);
    }
    res.json({
      departments: departments.map((item) => {
        const tree = nestCategories(grouped.get(String(item._id)) || []);
        return { ...presentDepartment(item), categories: tree };
      }),
    });
  })
);

mall.get(
  '/departments/:slug',
  asyncHandler(async (req, res) => {
    const department = await Department.findOne({ slug: req.params.slug, active: true });
    if (!department) throw new HttpError(404, 'Department not found');
    const categories = await Category.find({ department: department._id, active: true }).sort({ order: 1, name: 1 });
    res.json({ department: { ...presentDepartment(department), categories: nestCategories(categories) } });
  })
);

mall.get(
  '/categories/:department/:slug',
  asyncHandler(async (req, res) => {
    const department = await Department.findOne({ slug: req.params.department, active: true });
    if (!department) throw new HttpError(404, 'Department not found');
    const category = await Category.findOne({ department: department._id, slug: req.params.slug, active: true }).populate(
      'parent',
      'name slug emoji'
    );
    if (!category) throw new HttpError(404, 'Category not found');
    const children = await Category.find({ parent: category._id, active: true }).sort({ order: 1, name: 1 });
    const scope = await categoryProductScope(department._id, category.slug);
    const brands = await Product.distinct('brand', {
      department: scope.department,
      ...scope.match,
      status: 'active',
      brand: { $nin: [null, ''] },
    });
    const presented = {
      ...presentCategory(category),
      parentId: category.parent ? String(category.parent._id || category.parent) : null,
      parent: category.parent
        ? { id: String(category.parent._id), name: category.parent.name, slug: category.parent.slug, emoji: category.parent.emoji || '' }
        : null,
      children: children.map((child) => presentCategory(child)),
    };
    presented.filters = (presented.filters || []).map((filter) => {
      if (filter.key === 'brand' && (!filter.options || filter.options.length === 0)) {
        return { ...filter, options: brands.filter(Boolean).sort() };
      }
      return filter;
    });
    res.json({
      department: presentDepartment(department),
      category: presented,
    });
  })
);

/**
 * Listing pages that have products only through "also show in" categories or smart rules.
 * The store uses this to keep those pages in the sitemap and indexable.
 */
async function extraListingPaths(products) {
  const categories = await Category.find({ active: true }).select('name slug parent department rule').populate('department', 'slug active').lean();
  const byId = new Map(categories.map((item) => [String(item._id), item]));
  const listed = new Set(products.flatMap((item) => (item.extraCategories || []).map(String)));
  const paths = new Set();
  await Promise.all(
    categories.map(async (item) => {
      if (!item.department?.active) return;
      const parent = item.parent ? byId.get(String(item.parent)) : null;
      if (item.parent && !parent) return;
      const filled =
        listed.has(String(item._id)) ||
        (effectiveRule(item) &&
          (await Product.exists({ status: 'active', department: item.department._id, ...categoriesMatch([item]) })));
      if (!filled) return;
      const base = `/${item.department.slug}`;
      if (parent) paths.add(`${base}/${parent.slug}`);
      paths.add(parent ? `${base}/${parent.slug}/${item.slug}` : `${base}/${item.slug}`);
    })
  );
  return [...paths];
}

mall.get(
  '/products/slugs',
  asyncHandler(async (_req, res) => {
    const products = await Product.find({ status: 'active' })
      .select('slug images updatedAt ageBands audience price salePrice effectivePrice extraCategories')
      .populate('department', 'slug')
      .populate('category', 'slug')
      .populate('categoryParent', 'slug')
      .lean();
    res.json({
      listingPaths: await extraListingPaths(products),
      slugs: products
        .filter((item) => item.department?.slug && (item.categoryParent?.slug || item.category?.slug))
        .map((item) => ({
          slug: item.slug,
          department: item.department.slug,
          category: item.categoryParent?.slug || item.category.slug,
          leaf: item.category?.slug || null,
          ageBands: item.ageBands || [],
          audience: item.audience || [],
          price: item.effectivePrice ?? item.salePrice ?? item.price ?? null,
          updatedAt: item.updatedAt,
          images: (item.images || []).map((image) => image.url).filter(Boolean).slice(0, 5),
        })),
    });
  })
);

async function productFacets(scope) {
  const [priceRows, ageRows, audienceRows, brandRows, stockRows, saleRows] = await Promise.all([
    Product.aggregate([
      { $match: scope },
      {
        $group: {
          _id: null,
          min: { $min: '$effectivePrice' },
          max: { $max: '$effectivePrice' },
        },
      },
    ]),
    Product.aggregate([
      { $match: scope },
      { $unwind: '$ageBands' },
      { $group: { _id: '$ageBands', count: { $sum: 1 } } },
    ]),
    // Counted with the same match the filter uses, so "Boys 12" really opens 12 items.
    Promise.all(
      AUDIENCES.map(async (value) => ({
        _id: value,
        count: await Product.countDocuments({ $and: [scope, audienceMatch([value])] }),
      }))
    ),
    Product.aggregate([
      { $match: { ...scope, brand: { $nin: [null, ''] } } },
      { $group: { _id: '$brand', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Product.countDocuments({ ...scope, stock: { $gt: 0 } }),
    Product.countDocuments({ ...scope, ...ON_SALE }),
  ]);

  const ageCounts = Object.fromEntries(ageRows.map((row) => [row._id, row.count]));
  const audienceCounts = Object.fromEntries(audienceRows.map((row) => [row._id, row.count]));
  const price = priceRows[0] || {};

  return {
    price: {
      min: Number.isFinite(price.min) ? Math.floor(price.min) : 0,
      max: Number.isFinite(price.max) ? Math.ceil(price.max) : 10000,
    },
    ageBands: AGE_BANDS.map((value) => ({ value, count: ageCounts[value] || 0 })),
    audience: AUDIENCES.map((value) => ({ value, count: audienceCounts[value] || 0 })),
    brands: brandRows.map((row) => ({ value: row._id, count: row.count })),
    inStock: stockRows,
    onSale: saleRows,
  };
}

mall.get(
  '/products',
  asyncHandler(async (req, res) => {
    const scope = { status: 'active' };
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(48, Math.max(1, Number(req.query.limit) || 24));

    if (req.query.department) {
      const department = await Department.findOne({ slug: req.query.department, active: true }).select('_id');
      if (!department) {
        return res.json({
          items: [],
          total: 0,
          page,
          pages: 0,
          facets: {
            price: { min: 0, max: 10000 },
            ageBands: [],
            audience: [],
            brands: [],
            inStock: 0,
            onSale: 0,
          },
        });
      }
      scope.department = department._id;
      if (req.query.category) {
        const scoped = await categoryProductScope(department._id, String(req.query.category));
        if (!scoped) {
          return res.json({
            items: [],
            total: 0,
            page,
            pages: 0,
            facets: {
              price: { min: 0, max: 10000 },
              ageBands: [],
              audience: [],
              brands: [],
              inStock: 0,
              onSale: 0,
            },
          });
        }
        scope.$and = [scoped.match];
      }
    }

    if (req.query.q) {
      const pattern = new RegExp(escapeRegex(String(req.query.q).trim()), 'i');
      scope.$or = [{ title: pattern }, { brand: pattern }, { tags: pattern }];
    }

    if (req.query.tag) {
      const tags = String(req.query.tag)
        .split(',')
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean);
      if (tags.length) scope.tags = { $in: tags };
    }

    if (req.query.excludeAdult === '1') {
      scope.$nor = [{ ageBands: { $eq: ['12-plus'] } }];
    }

    const query = { ...scope };

    if (req.query.audience) {
      const audience = String(req.query.audience)
        .split(',')
        .map((value) => value.trim())
        .filter((value) => AUDIENCES.includes(value));
      if (audience.length) {
        query.$and = [...(query.$and || []), audienceMatch(audience)];
      }
    }

    if (req.query.age) {
      const ages = String(req.query.age)
        .split(',')
        .map((value) => value.trim())
        .filter((value) => AGE_BANDS.includes(value));
      if (ages.length) query.ageBands = { $in: ages };
    }

    if (req.query.brand) query.brand = String(req.query.brand).trim();
    if (req.query.inStock === '1') query.stock = { $gt: 0 };
    if (req.query.onSale === '1') {
      Object.assign(query, ON_SALE);
    }
    if (req.query.featured === '1') query.isFeatured = true;
    if (req.query.isNew === '1') query.newlyAdded = true;

    const { minPrice, maxPrice } = resolvePriceFilter(req.query);
    if (minPrice != null || maxPrice != null) {
      query.effectivePrice = {};
      if (minPrice != null) query.effectivePrice.$gte = minPrice;
      if (maxPrice != null) query.effectivePrice.$lte = maxPrice;
    }

    const sortKey = SORTS[req.query.sort] ? req.query.sort : 'popular';
    const [total, items, facets] = await Promise.all([
      Product.countDocuments(query),
      Product.find(query)
        .sort(SORTS[sortKey])
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('department', 'name slug themeKey')
        .populate('category', 'name slug color emoji')
        .populate('categoryParent', 'name slug color emoji'),
      productFacets(scope),
    ]);

    res.json({
      items: items.map((item) => presentProduct(item)),
      total,
      page,
      pages: Math.ceil(total / limit),
      facets,
    });
  })
);

mall.get(
  '/products/:slug',
  asyncHandler(async (req, res) => {
    const product = await Product.findOne({ slug: req.params.slug, status: 'active' })
      .populate('department', 'name slug themeKey')
      .populate('category', 'name slug color emoji parent')
      .populate('categoryParent', 'name slug color emoji');
    if (!product) throw new HttpError(404, 'Product not found');

    const relatedScope = product.categoryParent?._id || product.categoryParent || product.category._id || product.category;
    const tags = (product.tags || []).filter(Boolean);
    const relatedPopulate = (query) =>
      query
        .populate('department', 'name slug themeKey')
        .populate('category', 'name slug color emoji')
        .populate('categoryParent', 'name slug color emoji');
    const [tagMatches, categoryMatches, reviews] = await Promise.all([
      // Products sharing a tag come first ("You may also like").
      tags.length
        ? relatedPopulate(
            Product.find({ _id: { $ne: product._id }, status: 'active', tags: { $in: tags } })
              .sort({ isFeatured: -1, createdAt: -1 })
              .limit(8)
          )
        : [],
      relatedPopulate(
        Product.find({
          _id: { $ne: product._id },
          $or: [
            { categoryParent: relatedScope },
            { category: { $in: [relatedScope, ...(product.extraCategories || [])] } },
            { extraCategories: { $in: [product.category._id, ...(product.extraCategories || [])] } },
          ],
          status: 'active',
        })
          .sort({ isFeatured: -1, createdAt: -1 })
          .limit(8)
      ),
      Review.find({ product: product._id }).sort({ createdAt: -1 }).limit(40),
    ]);
    const seen = new Set();
    const related = [...tagMatches, ...categoryMatches]
      .filter((item) => {
        const id = String(item._id);
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      })
      .slice(0, 8);

    let otherReviews = [];
    if (!reviews.length) {
      const extras = await Review.find({ product: { $ne: product._id } })
        .sort({ createdAt: -1 })
        .limit(12)
        .populate({
          path: 'product',
          match: { status: 'active' },
          select: 'title slug images department category',
          populate: [
            { path: 'department', select: 'name slug' },
            { path: 'category', select: 'name slug' },
          ],
        });

      const seenProducts = new Set();
      for (const doc of extras) {
        if (!doc.product?._id) continue;
        const productKey = String(doc.product._id);
        if (seenProducts.has(productKey)) continue;
        seenProducts.add(productKey);
        otherReviews.push({
          ...presentReview(doc),
          product: {
            id: productKey,
            title: doc.product.title,
            slug: doc.product.slug,
            image: doc.product.images?.[0]?.url || '',
            department: doc.product.department
              ? { slug: doc.product.department.slug, name: doc.product.department.name }
              : null,
            category: doc.product.category
              ? { slug: doc.product.category.slug, name: doc.product.category.name }
              : null,
          },
        });
        if (otherReviews.length >= 3) break;
      }
    }

    res.json({
      product: presentProduct(product, { detail: true }),
      related: related.map((item) => presentProduct(item)),
      reviews: reviews.map(presentReview),
      otherReviews,
    });
  })
);

/** Reviews page: newest reviews across the store. */
mall.get(
  '/reviews',
  asyncHandler(async (req, res) => {
    const page = Math.min(500, Math.max(1, Number.parseInt(req.query.page, 10) || 1));
    const limit = Math.min(24, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
    res.json(await storeReviewsPage({ page, limit }));
  })
);

/** Play & Earn: the rules, for everyone (the /play page shows them to guests too). */
mall.get(
  '/rewards/settings',
  asyncHandler(async (_req, res) => {
    res.json({ settings: await loadRewardSettings() });
  })
);

/** Play & Earn wallet: balance, today, history. */
mall.get(
  '/rewards/me',
  requireMallAuth,
  asyncHandler(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(await rewardSummary(req.mallUserId));
  })
);

mall.post(
  '/games/start',
  gameLimit,
  requireMallAuth,
  validate(gameStartSchema),
  asyncHandler(async (req, res) => {
    res.json(await startRun(req.mallUserId, req.body.game, req.body.stage));
  })
);

mall.post(
  '/games/finish',
  gameLimit,
  requireMallAuth,
  validate(gameFinishSchema),
  asyncHandler(async (req, res) => {
    res.json(await finishRun(req.mallUserId, req.body));
  })
);

mall.get(
  '/products/:slug/reviews',
  asyncHandler(async (req, res) => {
    const product = await Product.findOne({ slug: req.params.slug, status: 'active' }).select('_id');
    if (!product) throw new HttpError(404, 'Product not found');
    const reviews = await Review.find({ product: product._id }).sort({ createdAt: -1 }).limit(40);
    res.json({ reviews: reviews.map(presentReview) });
  })
);

mall.post(
  '/products/:slug/reviews',
  writeLimit,
  validate(reviewSchema),
  asyncHandler(async (req, res) => {
    const product = await Product.findOne({ slug: req.params.slug, status: 'active' });
    if (!product) throw new HttpError(404, 'Product not found');
    const review = await Review.create({
      product: product._id,
      name: req.body.name,
      rating: req.body.rating,
      title: req.body.title || '',
      text: req.body.text,
      city: req.body.city || '',
      source: 'customer',
    });
    const rating = await refreshProductRating(product._id);
    pingRevalidate(['products', `product:${product.slug}`]);
    res.status(201).json({ review: presentReview(review), rating });
  })
);

mall.get(
  '/search/suggest',
  asyncHandler(async (req, res) => {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) return res.json({ items: [] });
    const pattern = new RegExp(escapeRegex(q), 'i');
    const items = await Product.find({ status: 'active', $or: [{ title: pattern }, { tags: pattern }, { brand: pattern }] })
      .sort({ isFeatured: -1, ratingAvg: -1 })
      .limit(6)
      .populate('department', 'name slug themeKey')
      .populate('category', 'name slug color');
    res.json({ items: items.map((item) => presentProduct(item)) });
  })
);

mall.get(
  '/settings/home',
  asyncHandler(async (_req, res) => {
    res.json(await loadHome());
  })
);

mall.get(
  '/settings/revision',
  asyncHandler(async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(await readStoreRevisions());
  })
);

mall.get(
  '/settings/checkout',
  asyncHandler(async (_req, res) => {
    const accounts = paymentAccounts();
    const shipping = await loadShippingSettings();
    res.json({
      freeShippingAt: shipping.freeAt,
      nearFee: shipping.nearFee,
      farFee: shipping.farFee,
      nearCities: shipping.nearCities,
      paymentMethods: [accounts.cod, accounts.jazzcash, accounts.easypaisa],
      cities: [
        'Karachi',
        'Lahore',
        'Islamabad',
        'Rawalpindi',
        'Faisalabad',
        'Multan',
        'Peshawar',
        'Quetta',
        'Hyderabad',
        'Sialkot',
        'Gujranwala',
        'Other',
      ],
    });
  })
);

mall.get(
  '/access/status',
  analyticsLimit,
  optionalMallAuth,
  asyncHandler(async (req, res) => {
    let visitorId = String(req.cookies?.[VISITOR_COOKIE] || '').trim();
    if (!visitorId || visitorId.length > 64) {
      visitorId = newTrackingId();
    }
    setTrackingCookie(res, VISITOR_COOKIE, visitorId);

    const guestId = String(req.cookies?.[GUEST_CART_COOKIE] || '').trim();
    const phone = String(req.query?.phone || '').trim();
    const email = String(req.query?.email || '').trim();

    const status = await checkAccessStatus({
      userId: req.mallUserId || undefined,
      guestId: guestId || undefined,
      visitorId,
      phone: phone || undefined,
      email: email || undefined,
    });

    res.json({
      blocked: status.blocked,
      reason: status.blocked ? status.reason || BLACKLIST_MESSAGE : '',
    });
  })
);

/** Batched browser events: pages, products, searches, cart changes. Admins and bots are not recorded. */
mall.post(
  '/analytics/events',
  eventsLimit,
  optionalMallAuth,
  asyncHandler(async (req, res) => {
    if (req.mallRole === 'admin' || looksLikeBot(req.get('user-agent'))) return res.json({ ok: true, skipped: true });
    const events = Array.isArray(req.body?.events) ? req.body.events : [];
    if (!events.length) return res.json({ ok: true, saved: 0 });
    let visitorId = String(req.cookies?.[VISITOR_COOKIE] || '').trim();
    if (!visitorId || visitorId.length > 64) {
      visitorId = newTrackingId();
      setTrackingCookie(res, VISITOR_COOKIE, visitorId);
    }
    const guestId = String(req.cookies?.[GUEST_CART_COOKIE] || '').trim().slice(0, 64);
    const saved = await saveEvents({ visitorId, guestId, userId: req.mallUserId || null, events, req });
    res.json({ ok: true, saved });
  })
);

mall.post(
  '/analytics/visit',
  analyticsLimit,
  optionalMallAuth,
  asyncHandler(async (req, res) => {
    const path = String(req.body?.path || '/').slice(0, 200);
    if (path.startsWith('/admin') || req.mallRole === 'admin' || looksLikeBot(req.get('user-agent'))) {
      return res.json({ ok: true, skipped: true });
    }

    let visitorId = String(req.cookies?.[VISITOR_COOKIE] || '').trim();
    if (!visitorId || visitorId.length > 64) {
      visitorId = newTrackingId();
    }
    setTrackingCookie(res, VISITOR_COOKIE, visitorId);

    const guestId = String(req.cookies?.[GUEST_CART_COOKIE] || '').trim();
    await assertNotBlocked({
      userId: req.mallUserId || undefined,
      guestId: guestId || undefined,
      visitorId,
    });

    const day = karachiDayKey();
    await MallVisit.updateOne(
      { visitorId, day },
      {
        $set: {
          path,
          lastSeenAt: new Date(),
          ...(req.mallUserId ? { userId: req.mallUserId } : {}),
          ...(guestId ? { guestId } : {}),
        },
        $setOnInsert: { visitorId, day },
      },
      { upsert: true }
    );

    res.json({ ok: true, day });
  })
);

mall.post(
  '/cart/sync',
  analyticsLimit,
  optionalMallAuth,
  asyncHandler(async (req, res) => {
    let guestId = String(req.cookies?.[GUEST_CART_COOKIE] || '').trim();
    if (!guestId || guestId.length > 64) {
      guestId = newTrackingId().replace(/^v_/, 'g_');
    }
    setTrackingCookie(res, GUEST_CART_COOKIE, guestId);

    const visitorId = String(req.cookies?.[VISITOR_COOKIE] || '').trim();
    const contactIn = req.body?.contact || {};
    await assertNotBlocked({
      userId: req.mallUserId || undefined,
      guestId,
      visitorId: visitorId || undefined,
      phone: contactIn.phone || undefined,
      email: contactIn.email || undefined,
    });

    const items = normalizeCartItems(req.body?.items);
    const itemCount = cartItemCount(items);
    let contact = {
      name: String(contactIn.name || '').trim().slice(0, 80),
      // One format (03XXXXXXXXX), so admin search finds "0300 1234567" and "+92 300…" alike.
      phone: normalizePhone(contactIn.phone).slice(0, 20),
      email: String(contactIn.email || '').trim().slice(0, 120).toLowerCase(),
      city: String(contactIn.city || '').trim().slice(0, 60),
    };

    if (req.mallUserId) {
      const customer = await MallCustomer.findById(req.mallUserId).select('name phone email').lean();
      if (customer) {
        contact = {
          name: contact.name || customer.name || '',
          phone: contact.phone || customer.phone || '',
          email: contact.email || customer.email || '',
          city: contact.city,
        };
      }
    }

    const query = req.mallUserId
      ? { $or: [{ user: req.mallUserId }, { guestId }], status: { $ne: 'converted' } }
      : { guestId, status: { $ne: 'converted' } };

    let cart = await MallCart.findOne(query).sort({ updatedAt: -1 });
    if (!cart) {
      cart = new MallCart({ guestId, user: req.mallUserId || undefined });
    }

    cart.guestId = guestId;
    if (req.mallUserId) cart.user = req.mallUserId;
    cart.items = items;
    cart.itemCount = itemCount;
    // Keep details we already have: a later sync without a phone must not wipe the number left at checkout.
    const before = cart.contact || {};
    cart.contact = {
      name: contact.name || before.name || '',
      phone: contact.phone || before.phone || '',
      email: contact.email || before.email || '',
      city: contact.city || before.city || '',
    };
    if (req.body?.stage === 'checkout' && cart.contact.phone) cart.checkoutAt = new Date();
    cart.lastSeenAt = new Date();
    cart.status = itemCount > 0 ? 'active' : cart.status === 'converted' ? 'converted' : 'active';
    if (!cart.resumeToken) cart.resumeToken = newResumeToken();
    await cart.save();

    res.json({
      ok: true,
      cartId: String(cart._id),
      itemCount: cart.itemCount,
      status: cart.status,
      resumeToken: cart.resumeToken || null,
    });
  })
);

/**
 * Public cart resume for WhatsApp / SMS links.
 * Restores items into the shopper's browser; does not expose contact details.
 */
mall.get(
  '/cart/resume/:token',
  resumeLimit,
  asyncHandler(async (req, res) => {
    const token = String(req.params.token || '').trim();
    if (!isValidResumeToken(token)) {
      throw new HttpError(404, 'This cart link is not valid.');
    }

    const cart = await MallCart.findOne({ resumeToken: token });
    if (!cart || cart.status === 'converted' || !(cart.itemCount > 0) || !cart.items?.length) {
      throw new HttpError(404, 'This cart is empty or already ordered.');
    }

    // Keep resume working across devices by aligning guest cookie to this cart.
    if (cart.guestId) {
      setTrackingCookie(res, GUEST_CART_COOKIE, cart.guestId);
    }

    cart.lastSeenAt = new Date();
    if (cart.status !== 'active') cart.status = 'active';
    await cart.save();

    res.set('Cache-Control', 'no-store');
    res.json({
      ok: true,
      items: (cart.items || []).map((item) => ({
        productId: item.productId,
        title: item.title,
        slug: item.slug || '',
        href: item.href || '',
        image: item.image || '',
        qty: item.qty,
      })),
      itemCount: cart.itemCount,
    });
  })
);

mall.post(
  '/quote',
  optionalMallAuth,
  validate(quoteSchema),
  asyncHandler(async (req, res) => {
    const ids = req.body.items.map((item) => item.productId);
    const products = await Product.find({ _id: { $in: ids }, status: 'active' });
    const byId = new Map(products.map((product) => [String(product._id), product]));
    const problems = [];
    const lines = [];

    for (const item of req.body.items) {
      const product = byId.get(item.productId);
      if (!product) {
        problems.push('A toy in your cart is no longer available.');
        continue;
      }
      if (product.stock < item.qty) {
        problems.push(
          product.stock > 0 ? `${product.title} only has ${product.stock} left.` : `${product.title} is sold out right now.`
        );
      }
      const unitPrice = product.salePrice > 0 && product.salePrice < product.price ? product.salePrice : product.price;
      lines.push({
        productId: String(product._id),
        title: product.title,
        qty: item.qty,
        unitPrice,
        lineTotal: unitPrice * item.qty,
        stock: product.stock,
      });
    }

    const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
    const shipping = await loadShippingSettings();
    const fee = await shippingFee(subtotal, req.body.city || 'Other');
    const advancePlan = normalizeAdvancePlan(req.body.advancePlan);
    // Play & Earn: what this signed-in customer could use on this order, and what is applied now.
    let credits = null;
    if (req.mallUserId) {
      const settings = await loadRewardSettings();
      const balance = await creditBalance(req.mallUserId);
      const usable = usableCredits({ subtotal, balance, settings });
      credits = {
        enabled: settings.enabled,
        balance,
        usable,
        applied: req.body.useCredits ? usable : 0,
        maxPercent: settings.maxPercent,
        minOrder: settings.minOrder,
      };
    }
    const creditAmount = credits?.applied || 0;
    // Returning customer: 10% off the products, if this phone has a reward waiting.
    const quotePhone = normalizePhone(req.body.phone);
    const reward = isPkMobile(quotePhone) ? await findUsableReward(quotePhone) : null;
    const loyaltyAmount = loyaltyAmountFor(lines, reward);
    const pricing = computeAdvancePricing({
      subtotal,
      shippingFee: fee,
      advancePlan,
      creditAmount,
      loyaltyAmount,
    });
    const plans = listAdvanceQuotes({ subtotal, shippingFee: fee, creditAmount, loyaltyAmount });
    res.json({
      lines,
      subtotal,
      fee,
      total: pricing.total,
      discountAmount: pricing.discountAmount,
      creditAmount: pricing.creditAmount,
      credits,
      loyalty: presentLoyalty(reward, { amount: loyaltyAmount, applied: pricing.loyaltyApplied }),
      advancePlan: pricing.planId,
      advanceAmount: pricing.advanceAmount,
      balanceAmount: pricing.balanceAmount,
      discountPercent: pricing.discountPercent,
      advancePercent: pricing.advancePercent,
      requiresReceipt: pricing.requiresReceipt,
      pricing,
      plans,
      problems,
      freeShippingAt: shipping.freeAt,
      nearFee: shipping.nearFee,
      farFee: shipping.farFee,
      nearCities: shipping.nearCities,
    });
  })
);

mall.post(
  '/orders',
  orderLimit,
  optionalMallAuth,
  validate(orderSchema),
  asyncHandler(async (req, res) => {
    const phone = normalizePhone(req.body.customer.phone);
    if (!isPkMobile(phone)) {
      throw new HttpError(400, 'Phone number should look like 03XX-XXXXXXX.');
    }
    const email = String(req.body.customer?.email || '').trim().toLowerCase();
    let whatsapp = normalizePhone(req.body.customer?.whatsapp || '');
    if (whatsapp && !isPkMobile(whatsapp)) {
      throw new HttpError(400, 'WhatsApp number should look like 03XX-XXXXXXX.');
    }
    if (!whatsapp) whatsapp = '';

    const guestId = String(req.cookies?.[GUEST_CART_COOKIE] || '').trim();
    const visitorId = String(req.cookies?.[VISITOR_COOKIE] || '').trim();
    await assertNotBlocked({
      userId: req.mallUserId || undefined,
      guestId: guestId || undefined,
      visitorId: visitorId || undefined,
      phone,
      email: email || undefined,
    });

    const ids = req.body.items.map((item) => item.productId);
    const products = await Product.find({ _id: { $in: ids }, status: 'active' });
    const byId = new Map(products.map((product) => [String(product._id), product]));

    const lines = [];
    for (const item of req.body.items) {
      const product = byId.get(item.productId);
      if (!product) throw new HttpError(400, 'A toy in your cart is no longer available.');
      if (product.stock < item.qty) {
        throw new HttpError(400, `${product.title} only has ${product.stock} left.`);
      }
      const unitPrice = product.salePrice > 0 && product.salePrice < product.price ? product.salePrice : product.price;
      lines.push({ product, qty: item.qty, unitPrice });
    }

    const decremented = [];
    try {
      for (const line of lines) {
        const updated = await Product.findOneAndUpdate(
          { _id: line.product._id, stock: { $gte: line.qty }, status: 'active' },
          { $inc: { stock: -line.qty } },
          { new: true }
        );
        if (!updated) throw new HttpError(409, `${line.product.title} just sold out. Refresh your cart and try again.`);
        decremented.push(line);
      }
    } catch (error) {
      await Promise.all(
        decremented.map((line) => Product.updateOne({ _id: line.product._id }, { $inc: { stock: line.qty } }))
      );
      throw error;
    }

    const subtotal = lines.reduce((sum, line) => sum + line.unitPrice * line.qty, 0);
    const fee = await shippingFee(subtotal, req.body.customer.city);
    const advancePlan = normalizeAdvancePlan(req.body.advancePlan);
    // Game credits are taken only for signed-in customers, and never more than the server allows.
    let creditAmount = 0;
    if (req.body.useCredits && req.mallUserId) {
      const settings = await loadRewardSettings();
      creditAmount = usableCredits({ subtotal, balance: await creditBalance(req.mallUserId), settings });
    }
    const reward = await findUsableReward(phone);
    const pricing = computeAdvancePricing({
      subtotal,
      shippingFee: fee,
      advancePlan,
      creditAmount,
      loyaltyAmount: loyaltyAmountFor(lines, reward),
    });
    if (pricing.requiresReceipt && req.body.paymentMethod === 'cod') {
      throw new HttpError(400, 'Choose JazzCash or EasyPaisa to send your advance payment.');
    }
    const orderNumber = await nextOrderNumber();
    const fragile = lines.some((line) => line.product.fragile);

    let order;
    let creditSpend = null;
    let rewardClaimed = false;
    try {
      if (pricing.creditAmount > 0) creditSpend = await spendCredits(req.mallUserId, pricing.creditAmount);
      // Claim the reward before the order is saved, so one reward cannot pay for two orders placed at once.
      if (pricing.loyaltyApplied) {
        rewardClaimed = await reserveReward(reward._id, { _id: null, orderNumber, total: pricing.total }, pricing.loyaltyAmount);
        if (!rewardClaimed) {
          throw new HttpError(409, 'Your returning-customer discount was just used on another order. Please check your total and try again.');
        }
      }
      const needsReceipt =
        pricing.requiresReceipt ||
        req.body.paymentMethod === 'jazzcash' ||
        req.body.paymentMethod === 'easypaisa';
      const receipt = needsReceipt
        ? await savePaymentReceipt(req.body.paymentReceipt, orderNumber)
        : undefined;
      order = await MallOrder.create({
        orderNumber,
        user: req.mallUserId || undefined,
        items: lines.map((line) => ({
          product: line.product._id,
          title: line.product.title,
          slug: line.product.slug,
          image: line.product.images?.[0]?.url || '',
          unitPrice: line.unitPrice,
          qty: line.qty,
        })),
        customer: {
          ...req.body.customer,
          phone,
          email,
          whatsapp: whatsapp || phone,
        },
        payment: {
          method: req.body.paymentMethod,
          status: pricing.advancePercent === 100 ? 'pending' : pricing.advancePercent > 0 ? 'partial' : 'pending',
          advancePlan: pricing.planId,
          discountPercent: pricing.discountPercent,
          discountAmount: pricing.discountAmount,
          creditsUsed: pricing.creditAmount,
          loyaltyAmount: pricing.loyaltyAmount,
          loyaltyReward: pricing.loyaltyApplied ? reward._id : null,
          advancePercent: pricing.advancePercent,
          advanceAmount: pricing.advanceAmount,
          balanceAmount: pricing.balanceAmount,
          advanceStatus: pricing.requiresReceipt ? 'pending' : 'none',
          ...(receipt ? { receipt } : {}),
        },
        shipping: { fee, courier: '' },
        pricing: {
          subtotal: pricing.subtotal,
          discountAmount: pricing.discountAmount,
          loyaltyAmount: pricing.loyaltyAmount,
          creditAmount: pricing.creditAmount,
          shippingFee: pricing.shippingFee,
          total: pricing.total,
          advanceAmount: pricing.advanceAmount,
          balanceAmount: pricing.balanceAmount,
        },
        subtotal,
        discountAmount: pricing.discountAmount,
        total: pricing.total,
        fragile,
        status: 'new',
        source: req.body.source,
      });
    } catch (error) {
      await Promise.all(
        lines.map((line) => Product.updateOne({ _id: line.product._id }, { $inc: { stock: line.qty } }))
      );
      await cancelSpend(creditSpend).catch((err) => console.error('[rewards] could not undo credit spend', err));
      if (rewardClaimed) await releaseReward(reward._id).catch((err) => console.error('[loyalty] could not give the reward back', err));
      throw error;
    }
    if (rewardClaimed) {
      await MallLoyaltyReward.updateOne({ _id: reward._id }, { 'usedOn.order': order._id });
    }
    if (creditSpend) {
      await RewardEntry.updateOne({ _id: creditSpend._id }, { order: order._id, orderNumber: order.orderNumber });
    }

    console.log(`[masti-mall] new order ${order.orderNumber} for ${phone}. Confirm on WhatsApp.`);
    pingRevalidate(['products', ...lines.map((line) => `product:${line.product.slug}`)]);

    await markCartConverted({
      guestId: guestId || undefined,
      userId: req.mallUserId || undefined,
      orderId: order._id,
    });

    // Guest checkout counts as sign-up: their details are saved for the next order.
    // The app keeps no cookies, so a new account's sign-in also comes back as a token for it.
    let appSession = null;
    if (!req.mallUserId) {
      try {
        const created = await attachGuestOrderToAccount(res, order, { name: req.body.customer.name, phone, email });
        if (created && req.body.source === 'app') appSession = created;
      } catch (error) {
        console.error('[masti-mall] could not attach order to an account', error);
      }
    }

    {
      const visitorId = String(req.cookies?.[VISITOR_COOKIE] || '').trim();
      const owner = req.mallUserId || (await MallOrder.findById(order._id).select('user').lean())?.user || null;
      await logServerEvent({ visitorId, userId: owner, type: 'order', path: '/checkout', title: order.orderNumber, value: order.total, ref: order.orderNumber });
      await linkVisitor(visitorId, owner);
    }

    res.status(201).json({
      orderNumber: order.orderNumber,
      order: presentOrder(order),
      ...(appSession ? { token: appSession.token, customer: publicCustomer(appSession.customer) } : {}),
    });
  })
);

mall.get(
  '/orders/:orderNumber',
  trackLimit,
  asyncHandler(async (req, res) => {
    const phone = normalizePhone(req.query.phone);
    if (!isPkMobile(phone)) throw new HttpError(400, 'Phone number should look like 03XX-XXXXXXX.');
    const saved = await MallOrder.findOne({ orderNumber: req.params.orderNumber, 'customer.phone': phone });
    if (!saved) throw new HttpError(404, 'Order not found');
    const order = await refreshForShopper(saved);
    // Delivered: show the 10% reward this order earned for the next one.
    const reward = order.status === 'delivered' ? await rewardEarnedBy(order._id) : null;
    res.json({ order: presentOrder(order), reward });
  })
);

/** Record a sign-in on this browser's history and put the shopper's name on its earlier visits. */
async function noteSignIn(req, customer, title) {
  if (customer.role === 'admin') return;
  const visitorId = String(req.cookies?.[VISITOR_COOKIE] || '').trim();
  await logServerEvent({ visitorId, userId: customer._id, type: 'signin', title });
  await linkVisitor(visitorId, customer._id);
}

function publicCustomer(customer) {
  return {
    id: String(customer._id),
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
    role: customer.role,
    hasPassword: Boolean(customer.passwordHash),
    avatar: customer.avatar || '',
    emailVerified: customer.emailStatus === 'verified' || Boolean(customer.googleId),
  };
}

/**
 * Sign this device in. The website keeps the session in an httpOnly cookie; the mobile app keeps
 * no cookies, so when it asks (header X-Mall-Client: app) the token also comes back in the JSON body.
 */
function startSession(req, res, customer) {
  const token = signMallToken(customer);
  setMallCookie(res, token);
  return String(req.get('x-mall-client') || '').toLowerCase() === 'app' ? { token } : {};
}

/**
 * After a guest order:
 * - new phone → create a password-less account, link the order, and sign this device in,
 *   so the next checkout fills itself. The shopper can set a password from Account.
 * - phone already has an account → only link the order to it. We never sign someone in
 *   just because they typed a phone number.
 */
async function attachGuestOrderToAccount(res, order, { name, phone, email }) {
  const existing = await MallCustomer.findOne({ phone, emailStatus: { $ne: 'pending' } }).sort({ createdAt: -1 });
  if (existing) {
    await MallOrder.updateOne({ _id: order._id, user: null }, { $set: { user: existing._id } });
    return;
  }
  const emailFree = email ? !(await MallCustomer.exists({ email })) : false;
  const customer = await MallCustomer.create({
    name: String(name || '').trim(),
    phone,
    ...(emailFree ? { email } : {}),
    role: 'customer',
    source: 'order',
  });
  await MallOrder.updateOne({ _id: order._id }, { $set: { user: customer._id } });
  const token = signMallToken(customer);
  setMallCookie(res, token);
  return { token, customer };
}

/**
 * Which account a sign-up belongs to. A sign-up that never entered its code holds nothing, so its email
 * and phone stay free. An account made at checkout has no password yet: signing up with its phone completes it.
 */
async function signupTarget({ email, phone }) {
  const [byEmail, byPhone] = await Promise.all([
    MallCustomer.findOne({ email }),
    MallCustomer.find({ phone, emailStatus: { $ne: 'pending' } }).sort({ createdAt: -1 }),
  ]);
  const pending = byEmail?.emailStatus === 'pending' ? byEmail : null;
  const unclaimed = byPhone.length && byPhone.every((item) => !item.passwordHash && !item.googleId) ? byPhone[0] : null;
  if (byEmail && !pending && (!unclaimed || String(byEmail._id) !== String(unclaimed._id))) {
    throw new HttpError(409, 'Email already registered. Log in, or use "Forgot password?".', 'EMAIL_TAKEN');
  }
  if (byPhone.length && !unclaimed) {
    throw new HttpError(409, 'Phone number already registered. Log in, or use "Forgot password?".', 'PHONE_TAKEN');
  }
  return { pending, unclaimed };
}

/** An unconfirmed sign-up is about to become usable: it may not keep a phone that belongs to somebody else. */
async function releaseTakenPhone(customer) {
  if (customer.emailStatus !== 'pending' || !customer.phone) return;
  const taken = await MallCustomer.exists({ _id: { $ne: customer._id }, phone: customer.phone, emailStatus: { $ne: 'pending' } });
  if (taken) customer.phone = undefined;
}

/** Make the account ready to use. `verified` = the emailed code was right. */
async function finishSignup({ name, email, phone, passwordHash }, verified) {
  const { pending, unclaimed } = await signupTarget({ email, phone });
  // The email can belong to one account only: the checkout account (with its orders) wins.
  if (pending && unclaimed) await MallCustomer.deleteOne({ _id: pending._id, emailStatus: 'pending' });
  const customer = unclaimed || pending || new MallCustomer({ role: 'customer' });
  customer.set({ name: String(name).trim(), email, phone, passwordHash, emailStatus: verified ? 'verified' : '' });
  await customer.save();
  return customer;
}

mall.post(
  '/auth/register',
  writeLimit,
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const phone = normalizePhone(req.body.phone);
    if (!isPkMobile(phone)) throw new HttpError(400, 'Phone number should look like 03XX-XXXXXXX.');
    const email = req.body.email.toLowerCase().trim();
    const guestId = String(req.cookies?.[GUEST_CART_COOKIE] || '').trim();
    const visitorId = String(req.cookies?.[VISITOR_COOKIE] || '').trim();
    await assertNotBlocked({
      guestId: guestId || undefined,
      visitorId: visitorId || undefined,
      phone,
      email,
    });
    const { pending, unclaimed } = await signupTarget({ email, phone });
    if (req.body.emailCode) await assertCanEmail(email);
    const name = String(req.body.name).trim();
    const passwordHash = await bcrypt.hash(req.body.password, 10);
    if (req.body.emailCode) {
      try {
        const verify = await requestCode({ purpose: 'signup', email, name, signup: { name, phone, passwordHash } });
        // Keep the sign-up even if they never enter the code, so admin sees it as "Not verified".
        if (!pending && !unclaimed) {
          await MallCustomer.create({ name, email, phone, passwordHash, role: 'customer', emailStatus: 'pending' });
        }
        return res.status(202).json({ verify });
      } catch (error) {
        // No email could go out: never lose a customer over that. They join as "Not verified".
        if (!(error instanceof CodeNotSent)) throw error;
      }
    }
    const customer = await finishSignup({ name, email, phone, passwordHash }, false);
    const session = startSession(req, res, customer);
    await noteSignIn(req, customer, 'Created account');
    res.status(201).json({ customer: publicCustomer(customer), ...session });
  })
);

/** The code from the sign-up email: opens the account and signs this device in. */
mall.post(
  '/auth/verify',
  checkCodeLimit,
  validate(codeSchema),
  asyncHandler(async (req, res) => {
    const row = await useCode(req.body.ticket, 'signup', req.body.code);
    let customer;
    if (row.customer) {
      // Signed in with the right password before confirming the email.
      customer = await MallCustomer.findById(row.customer);
      if (!customer) throw new HttpError(404, 'This account no longer exists. Please sign up again.', 'ACCOUNT_NOT_FOUND');
      await releaseTakenPhone(customer);
      customer.emailStatus = 'verified';
      await customer.save();
    } else {
      customer = await finishSignup({ ...row.signup, email: row.email }, true);
    }
    await assertNotBlocked({ userId: customer._id, phone: customer.phone || undefined, email: customer.email || undefined });
    const session = startSession(req, res, customer);
    await noteSignIn(req, customer, 'Created account');
    res.status(201).json({ customer: publicCustomer(customer), ...session });
  })
);

const CANNOT_EMAIL = () =>
  new HttpError(503, 'We cannot send emails right now. Please try again later, or WhatsApp us on 0323-4008282.', 'EMAIL_DOWN');

mall.post(
  '/auth/code/resend',
  sendCodeLimit,
  validate(resendSchema),
  asyncHandler(async (req, res) => {
    try {
      res.json({ verify: await resendCode(req.body.ticket, req.body.purpose) });
    } catch (error) {
      if (error instanceof CodeNotSent) throw CANNOT_EMAIL();
      throw error;
    }
  })
);

/** Forgot password, step 1: email a code to the account's address. */
mall.post(
  '/auth/forgot',
  sendCodeLimit,
  validate(forgotSchema),
  asyncHandler(async (req, res) => {
    const { identifier } = req.body;
    const byEmail = identifier.includes('@');
    if (!byEmail && !isPkMobile(identifier)) {
      throw new HttpError(400, 'Enter a valid email or a phone number like 03XX-XXXXXXX.', 'BAD_IDENTIFIER');
    }
    const found = await MallCustomer.find({
      role: { $ne: 'admin' },
      ...(byEmail ? { email: identifier.toLowerCase() } : { phone: normalizePhone(identifier), emailStatus: { $ne: 'pending' } }),
    })
      .sort({ createdAt: -1 })
      .limit(5);
    if (!found.length) {
      throw new HttpError(
        404,
        byEmail
          ? 'No account found with this email. Please create an account.'
          : 'No account found with this phone number. Please create an account.',
        'ACCOUNT_NOT_FOUND'
      );
    }
    const customer = found.find((item) => item.email);
    if (!customer) {
      throw new HttpError(400, 'This account has no email. WhatsApp us on 0323-4008282 and we will help you.', 'NO_EMAIL');
    }
    await assertNotBlocked({ userId: customer._id, phone: customer.phone || undefined, email: customer.email });
    await assertCanEmail(customer.email);
    try {
      res.json({ verify: await requestCode({ purpose: 'reset', email: customer.email, name: customer.name, customer: customer._id }) });
    } catch (error) {
      if (error instanceof CodeNotSent) throw CANNOT_EMAIL();
      throw error;
    }
  })
);

/** Forgot password, step 2: the code and the new password. Signs this device in and every other one out. */
mall.post(
  '/auth/reset',
  checkCodeLimit,
  validate(resetSchema),
  asyncHandler(async (req, res) => {
    const row = await useCode(req.body.ticket, 'reset', req.body.code);
    const customer = await MallCustomer.findOne({ _id: row.customer, email: row.email, role: { $ne: 'admin' } });
    if (!customer) throw new HttpError(404, 'This account no longer exists. Please sign up again.', 'ACCOUNT_NOT_FOUND');
    customer.passwordHash = await bcrypt.hash(req.body.password, 10);
    customer.passwordChangedAt = new Date();
    await releaseTakenPhone(customer);
    customer.emailStatus = 'verified';
    await customer.save();
    await assertNotBlocked({ userId: customer._id, phone: customer.phone || undefined, email: customer.email });
    const session = startSession(req, res, customer);
    await noteSignIn(req, customer, 'Reset password');
    res.json({ customer: publicCustomer(customer), ...session });
  })
);

mall.post(
  '/auth/login',
  signInLimit,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const identifier = String(req.body.identifier || req.body.email || '').trim();
    const byEmail = identifier.includes('@');
    if (!byEmail && !isPkMobile(identifier)) {
      throw new HttpError(400, 'Enter a valid email or a phone number like 03XX-XXXXXXX.', 'BAD_IDENTIFIER');
    }
    // Older data may hold the same phone on more than one account: try each one's password.
    const candidates = byEmail
      ? await MallCustomer.find({ email: identifier.toLowerCase() }).limit(1)
      : await MallCustomer.find({ phone: normalizePhone(identifier) }).sort({ createdAt: -1 }).limit(5);
    if (!candidates.length) {
      throw new HttpError(
        404,
        byEmail
          ? 'No account found with this email. Please create an account.'
          : 'No account found with this phone number. Please create an account.',
        'ACCOUNT_NOT_FOUND'
      );
    }
    if (candidates.every((candidate) => !candidate.passwordHash)) {
      throw new HttpError(
        401,
        'No password set yet for this account. Use "Forgot password?" to set one, or create an account with the same phone number.',
        'NO_PASSWORD'
      );
    }
    let customer = null;
    for (const candidate of candidates) {
      if (!candidate.passwordHash) continue;
      if (await bcrypt.compare(req.body.password, candidate.passwordHash)) {
        customer = candidate;
        break;
      }
    }
    if (!customer) throw new HttpError(401, 'Wrong password. Please try again.', 'WRONG_PASSWORD');
    await assertNotBlocked({
      userId: customer._id,
      phone: customer.phone || undefined,
      email: customer.email || undefined,
      guestId: String(req.cookies?.[GUEST_CART_COOKIE] || '').trim() || undefined,
      visitorId: String(req.cookies?.[VISITOR_COOKIE] || '').trim() || undefined,
    });
    if (customer.emailStatus === 'pending') {
      if (!req.body.emailCode) {
        throw new HttpError(403, 'Please confirm your email first. Log in on www.mastimall.pk to get a code.', 'EMAIL_PENDING');
      }
      await assertCanEmail(customer.email);
      try {
        const verify = await requestCode({ purpose: 'signup', email: customer.email, name: customer.name, customer: customer._id });
        return res.status(202).json({ verify });
      } catch (error) {
        if (!(error instanceof CodeNotSent)) throw error;
        await releaseTakenPhone(customer);
        customer.emailStatus = '';
        await customer.save();
      }
    }
    const session = startSession(req, res, customer);
    await noteSignIn(req, customer, 'Signed in');
    res.json({ customer: publicCustomer(customer), ...session });
  })
);

/**
 * Google sign-in (One Tap or the "Continue with Google" button). Google confirms the email,
 * so a shopper account with the same email is signed in and linked. Admin accounts never sign in this way.
 */
mall.post(
  '/auth/google',
  signInLimit,
  asyncHandler(async (req, res) => {
    const profile = await verifyGoogleCredential(String(req.body?.credential || ''));
    let customer = await MallCustomer.findOne({ googleId: profile.sub });
    if (!customer) customer = await MallCustomer.findOne({ email: profile.email });
    if (customer?.role === 'admin') {
      throw new HttpError(403, 'Admins sign in with their password.', 'ADMIN_GOOGLE');
    }
    await assertNotBlocked({
      userId: customer?._id,
      email: profile.email,
      phone: customer?.phone || undefined,
      guestId: String(req.cookies?.[GUEST_CART_COOKIE] || '').trim() || undefined,
      visitorId: String(req.cookies?.[VISITOR_COOKIE] || '').trim() || undefined,
    });
    let created = false;
    if (!customer) {
      customer = await MallCustomer.create({
        name: profile.name,
        email: profile.email,
        googleId: profile.sub,
        avatar: profile.picture,
        source: 'google',
        emailStatus: 'verified',
        role: 'customer',
      });
      created = true;
    } else {
      // Somebody signed up with this email but never confirmed it: the real owner is here now, so that password goes.
      if (customer.emailStatus === 'pending') {
        customer.passwordHash = undefined;
        await releaseTakenPhone(customer);
      }
      if (customer.email === profile.email) customer.emailStatus = 'verified';
      if (!customer.googleId) customer.googleId = profile.sub;
      if (!customer.name) customer.name = profile.name;
      // Keep a photo the customer uploaded; otherwise use (or refresh) the Google photo.
      if (profile.picture && !String(customer.avatar || '').startsWith('data:')) customer.avatar = profile.picture;
      await customer.save();
    }
    const session = startSession(req, res, customer);
    await noteSignIn(req, customer, created ? 'Joined with Google' : 'Signed in with Google');
    res.status(created ? 201 : 200).json({ customer: publicCustomer(customer), created, ...session });
  })
);

mall.post('/auth/logout', (_req, res) => {
  clearMallCookie(res);
  res.json({ ok: true });
});

/**
 * Delete my account (the app stores require this). Orders stay for the shop's records and
 * delivery, but are no longer linked to an account; the saved cart, game credits and
 * personal details go. Admin accounts can't be deleted.
 */
mall.delete(
  '/auth/me',
  requireMallAuth,
  writeLimit,
  asyncHandler(async (req, res) => {
    const customer = await MallCustomer.findById(req.mallUserId);
    if (!customer) throw new HttpError(401, 'Not authenticated');
    if (customer.role === 'admin') throw new HttpError(403, 'The admin account cannot be deleted.', 'ADMIN_DELETE');
    const id = customer._id;
    await Promise.all([
      MallOrder.updateMany({ user: id }, { $set: { user: null } }),
      MallCart.deleteMany({ user: id }),
      RewardEntry.deleteMany({ customer: id }),
      GameRun.deleteMany({ customer: id }),
      MallLoyaltyReward.updateMany({ user: id }, { $set: { user: null } }),
      MallEvent.updateMany({ userId: id }, { $set: { userId: null } }),
      MallVisit.updateMany({ userId: id }, { $set: { userId: null } }),
    ]);
    await MallCustomer.deleteOne({ _id: id, role: { $ne: 'admin' } });
    clearMallCookie(res);
    res.json({ ok: true });
  })
);

mall.get(
  '/auth/me',
  requireMallAuth,
  asyncHandler(async (req, res) => {
    const customer = await MallCustomer.findById(req.mallUserId);
    if (!customer) throw new HttpError(401, 'Not authenticated');
    // Last delivery details, so checkout can be pre-filled for a signed-in shopper.
    const lastOrder = await MallOrder.findOne(
      customer.phone ? { $or: [{ user: customer._id }, { 'customer.phone': customer.phone }] } : { user: customer._id }
    )
      .sort({ createdAt: -1 })
      .select('customer.city customer.address customer.whatsapp')
      .lean();
    res.json({
      customer: publicCustomer(customer),
      lastDelivery: lastOrder?.customer
        ? {
            city: lastOrder.customer.city || '',
            address: lastOrder.customer.address || '',
            whatsapp: lastOrder.customer.whatsapp || '',
          }
        : null,
    });
  })
);

mall.patch(
  '/auth/me',
  requireMallAuth,
  writeLimit,
  validate(profileUpdateSchema),
  asyncHandler(async (req, res) => {
    const customer = await MallCustomer.findById(req.mallUserId);
    if (!customer) throw new HttpError(401, 'Not authenticated');
    const phone = normalizePhone(req.body.phone);
    if (!isPkMobile(phone)) throw new HttpError(400, 'Phone number should look like 03XX-XXXXXXX.');
    if (phone !== customer.phone && (await MallCustomer.exists({ phone, _id: { $ne: customer._id } }))) {
      throw new HttpError(409, 'Phone number already registered.', 'PHONE_TAKEN');
    }
    customer.name = String(req.body.name).trim();
    customer.phone = phone;
    await customer.save();
    res.json({ customer: publicCustomer(customer) });
  })
);

/** Profile photo: a small square JPEG/PNG/WebP made in the browser (about 256 px), or '' to remove it. */
const AVATAR_PATTERN = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const AVATAR_MAX_CHARS = 200_000;
mall.patch(
  '/auth/me/avatar',
  requireMallAuth,
  writeLimit,
  asyncHandler(async (req, res) => {
    const customer = await MallCustomer.findById(req.mallUserId);
    if (!customer) throw new HttpError(401, 'Not authenticated');
    const avatar = typeof req.body?.avatar === 'string' ? req.body.avatar.trim() : null;
    if (avatar === null) throw new HttpError(400, 'Choose a photo.');
    if (avatar && (avatar.length > AVATAR_MAX_CHARS || !AVATAR_PATTERN.test(avatar))) {
      throw new HttpError(400, 'Photo must be a JPG, PNG or WebP image under 150 KB.');
    }
    customer.avatar = avatar;
    await customer.save();
    res.json({ customer: publicCustomer(customer) });
  })
);

/** First password for an account made at checkout (signed in on the device that ordered). */
mall.post(
  '/auth/password',
  requireMallAuth,
  writeLimit,
  asyncHandler(async (req, res) => {
    const password = String(req.body?.password || '');
    if (password.length < 8 || password.length > 80) {
      throw new HttpError(400, 'Use at least 8 characters.', 'WEAK_PASSWORD');
    }
    const customer = await MallCustomer.findById(req.mallUserId);
    if (!customer) throw new HttpError(401, 'Not authenticated');
    if (customer.passwordHash) throw new HttpError(400, 'Your account already has a password.', 'HAS_PASSWORD');
    customer.passwordHash = await bcrypt.hash(password, 10);
    await customer.save();
    res.json({ customer: publicCustomer(customer) });
  })
);

mall.get(
  '/account/orders',
  requireMallAuth,
  asyncHandler(async (req, res) => {
    const customer = await MallCustomer.findById(req.mallUserId);
    if (!customer) throw new HttpError(401, 'Not authenticated');

    // Attach older guest orders that used the same phone
    if (customer.phone) {
      await MallOrder.updateMany(
        {
          'customer.phone': customer.phone,
          $or: [{ user: null }, { user: { $exists: false } }],
        },
        { $set: { user: customer._id } }
      );
    }

    const query = customer.phone
      ? { $or: [{ user: customer._id }, { 'customer.phone': customer.phone }] }
      : { user: customer._id };

    const orders = await MallOrder.find(query).sort({ createdAt: -1 }).limit(50);
    res.json({
      orders: orders.map(presentOrder),
      customer: publicCustomer(customer),
    });
  })
);

mall.get(
  '/wishlist',
  requireMallAuth,
  asyncHandler(async (req, res) => {
    const customer = await MallCustomer.findById(req.mallUserId).populate({
      path: 'wishlist',
      match: { status: 'active' },
      populate: [
        { path: 'department', select: 'name slug themeKey' },
        { path: 'category', select: 'name slug color' },
      ],
    });
    const items = (customer?.wishlist || []).filter(Boolean).map((item) => presentProduct(item));
    res.json({ items });
  })
);

mall.post(
  '/wishlist',
  requireMallAuth,
  validate(wishlistSchema),
  asyncHandler(async (req, res) => {
    const product = await Product.findOne({ _id: req.body.productId, status: 'active' }).select('_id');
    if (!product) throw new HttpError(404, 'Product not found');
    const update =
      req.body.action === 'remove'
        ? { $pull: { wishlist: product._id } }
        : { $addToSet: { wishlist: product._id } };
    await MallCustomer.updateOne({ _id: req.mallUserId }, update);
    res.json({ ok: true });
  })
);

mall.post(
  '/notify',
  writeLimit,
  validate(notifySchema),
  asyncHandler(async (req, res) => {
    const phone = normalizePhone(req.body.phone);
    if (!isPkMobile(phone)) throw new HttpError(400, 'Phone number should look like 03XX-XXXXXXX.');
    const product = await Product.findOne({ _id: req.body.productId, status: 'active' }).select('_id');
    if (!product) throw new HttpError(404, 'Product not found');
    await Notify.updateOne(
      { product: product._id, phone },
      { $setOnInsert: { product: product._id, phone } },
      { upsert: true }
    );
    res.status(201).json({ ok: true });
  })
);

mall.post(
  '/support/threads',
  writeLimit,
  validate(supportStartSchema),
  asyncHandler(async (req, res) => {
    const phone = normalizePhone(req.body.phone);
    if (!isPkMobile(phone)) throw new HttpError(400, 'Phone number should look like 03XX-XXXXXXX.');
    const publicId = req.body.publicId || newPublicId();
    let thread = await SupportThread.findOne({ publicId });
    if (!thread) {
      thread = await SupportThread.create({
        publicId,
        name: req.body.name,
        phone,
        status: 'open',
        lastMessageAt: new Date(),
        lastPreview: '',
        unreadAdmin: 0,
        unreadCustomer: 0,
      });
      await appendMessage(thread, {
        from: 'system',
        body: 'Thanks for reaching out. A Masti Mall teammate will reply here shortly.',
      });
    } else {
      thread.name = req.body.name;
      thread.phone = phone;
      await thread.save();
    }
    const message = await appendMessage(thread, { from: 'customer', body: req.body.body });
    const messages = await SupportMessage.find({ thread: thread._id }).sort({ createdAt: 1 }).limit(200);
    res.status(201).json({
      thread: presentThread(thread),
      message: presentMessage(message),
      messages: messages.map(presentMessage),
    });
  })
);

mall.get(
  '/support/threads/:publicId',
  asyncHandler(async (req, res) => {
    const thread = await SupportThread.findOne({ publicId: req.params.publicId });
    if (!thread) throw new HttpError(404, 'Conversation not found');
    // Only clear unread when the chat UI is open (markRead=1). Polling must not wipe it.
    if (req.query.markRead === '1' && thread.unreadCustomer) {
      thread.unreadCustomer = 0;
      await thread.save();
    }
    const messages = await SupportMessage.find({ thread: thread._id }).sort({ createdAt: 1 }).limit(200);
    res.set('Cache-Control', 'no-store');
    res.json({ thread: presentThread(thread), messages: messages.map(presentMessage) });
  })
);

mall.post(
  '/support/threads/:publicId/messages',
  writeLimit,
  validate(supportReplySchema),
  asyncHandler(async (req, res) => {
    const thread = await SupportThread.findOne({ publicId: req.params.publicId });
    if (!thread) throw new HttpError(404, 'Conversation not found');
    const message = await appendMessage(thread, { from: 'customer', body: req.body.body });
    res.status(201).json({ thread: presentThread(thread), message: presentMessage(message) });
  })
);

export default mall;
