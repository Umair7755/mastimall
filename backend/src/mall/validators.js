import { z } from 'zod';
import {
  AGE_BANDS,
  AUDIENCES,
  CHECKOUT_PAYMENT_METHODS,
  ORDER_STATUSES,
} from './constants.js';
import { HERO_TONES, MAX_HERO_SLIDES } from './lib/heroSlides.js';

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  phone: z.string().trim().min(10).max(20),
  password: z.string().min(8).max(80),
  /** Sent by clients that can show the "enter the code" step. Older app versions sign in straight away. */
  emailCode: z.boolean().optional(),
});

const ticket = z.string().min(20).max(64);
const code = z
  .string()
  .transform((value) => value.replace(/\D/g, ''))
  .refine((value) => value.length === 6, { message: 'Enter the 6 numbers from the email.' });

export const codeSchema = z.object({ ticket, code });
export const resendSchema = z.object({ ticket, purpose: z.enum(['signup', 'reset']) });
export const forgotSchema = z.object({ identifier: z.string().trim().min(1).max(120) });
export const resetSchema = z.object({ ticket, code, password: z.string().min(8).max(80) });

/** Sign in with email or phone. `email` is kept for older clients. */
export const loginSchema = z
  .object({
    identifier: z.string().trim().max(120).optional(),
    email: z.string().trim().max(120).optional(),
    password: z.string().min(1).max(200),
    emailCode: z.boolean().optional(),
  })
  .refine((data) => Boolean(data.identifier || data.email), {
    message: 'Enter your email or phone number.',
    path: ['identifier'],
  });

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(10).max(20),
});

const ADVANCE_PLANS = z.enum(['none', '25', '50', '100']);

export const quoteSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        qty: z.number().int().min(1).max(20),
      })
    )
    .min(1)
    .max(30),
  city: z.string().trim().min(2).max(80).optional().default('Other'),
  advancePlan: ADVANCE_PLANS.optional().default('none'),
  /** Play & Earn credits: signed-in customers only, capped on the server. */
  useCredits: z.boolean().optional().default(false),
  /** Checkout phone: finds a returning-customer reward. */
  phone: z.string().trim().max(20).optional().default(''),
});

export const gameStartSchema = z.object({
  game: z.enum(['run', 'plane']),
  stage: z.number().int().min(1).max(5),
});

export const gameFinishSchema = z.object({
  runId: z.string().trim().min(1).max(40),
  hits: z.number().int().min(0).max(1000),
});

export const orderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        qty: z.number().int().min(1).max(20),
      })
    )
    .min(1)
    .max(30),
  customer: z.object({
    name: z.string().trim().min(2).max(80),
    phone: z.string().trim().min(10).max(20),
    email: z
      .union([z.literal(''), z.string().trim().email().max(120)])
      .optional()
      .default(''),
    whatsapp: z.string().trim().max(20).optional().default(''),
    city: z.string().trim().min(2).max(80),
    address: z.string().trim().min(6).max(240),
    notes: z.string().trim().max(300).optional().default(''),
  }),
  paymentMethod: z.enum(CHECKOUT_PAYMENT_METHODS),
  paymentReceipt: z.string().max(4_000_000).optional().default(''),
  advancePlan: ADVANCE_PLANS.optional().default('none'),
  useCredits: z.boolean().optional().default(false),
  source: z.enum(['web', 'wishlist-whatsapp', 'app']).default('web'),
}).superRefine((data, ctx) => {
  const advance = data.advancePlan && data.advancePlan !== 'none';
  if (advance && data.paymentMethod === 'cod') {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['paymentMethod'],
      message: 'Choose JazzCash or EasyPaisa to send your advance payment.',
    });
  }
  if (data.paymentMethod === 'cod' && !advance) return;
  if (!data.paymentReceipt || data.paymentReceipt.length < 32) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['paymentReceipt'],
      message: advance
        ? 'Please attach your advance payment receipt (JazzCash or EasyPaisa).'
        : 'Please attach your JazzCash or EasyPaisa payment receipt.',
    });
  }
});

export const notifySchema = z.object({
  productId: z.string().min(1),
  phone: z.string().trim().min(10).max(20),
});

export const wishlistSchema = z.object({
  productId: z.string().min(1),
  action: z.enum(['add', 'remove']).default('add'),
});

export const departmentSchema = z.object({
  name: z.string().trim().min(2).max(60),
  slug: z.string().trim().min(2).max(40),
  themeKey: z.string().trim().min(2).max(40).optional(),
  order: z.number().int().optional(),
  active: z.boolean().optional(),
  banner: z.object({ url: z.string(), alt: z.string().optional() }).optional(),
  seo: z.object({ title: z.string().optional(), description: z.string().optional() }).optional(),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().min(2).max(60),
  departmentId: z.string().min(1),
  parentId: z.string().min(1).nullable().optional(),
  emoji: z.string().trim().max(16).optional(),
  image: z.object({ url: z.string(), alt: z.string().optional() }).optional(),
  color: z.string().optional(),
  order: z.number().int().optional(),
  active: z.boolean().optional(),
  rule: z
    .object({
      mode: z.enum(['auto', 'custom', 'off']),
      audience: z.array(z.enum(AUDIENCES)).optional(),
      ageBands: z.array(z.enum(AGE_BANDS)).optional(),
      minPrice: z.number().min(0).nullable().optional(),
      maxPrice: z.number().min(0).nullable().optional(),
      onSale: z.boolean().optional(),
    })
    .refine((rule) => !(rule.minPrice > 0 && rule.maxPrice > 0) || rule.minPrice <= rule.maxPrice, {
      message: 'The lowest price must be below the highest price.',
    })
    .optional(),
  filters: z
    .array(z.object({ key: z.string(), label: z.string(), type: z.string(), options: z.array(z.string()).optional() }))
    .optional(),
  seo: z.object({ title: z.string().optional(), description: z.string().optional(), intro: z.string().optional() }).optional(),
});

export const productSchema = z.object({
  title: z.string().trim().min(2).max(140),
  slug: z.string().trim().min(2).max(140),
  sku: z.string().trim().optional(),
  description: z.string().max(4000).optional(),
  highlights: z.array(z.string()).max(8).optional(),
  price: z.number().positive(),
  salePrice: z.number().positive().nullable().optional(),
  stock: z.number().int().min(0).optional(),
  images: z.array(z.object({ url: z.string(), alt: z.string().optional() })).optional(),
  videos: z.array(z.object({ url: z.string(), alt: z.string().optional() })).optional(),
  model3d: z.object({ glbUrl: z.string().optional(), posterUrl: z.string().optional() }).optional(),
  departmentId: z.string().min(1),
  categoryId: z.string().min(1),
  subcategoryId: z.string().min(1).nullable().optional(),
  extraCategoryIds: z.array(z.string().min(1)).max(15).optional(),
  audience: z.array(z.enum(AUDIENCES)).optional(),
  ageBands: z.array(z.enum(AGE_BANDS)).optional(),
  brand: z.string().optional(),
  tags: z.array(z.string()).optional(),
  weightGrams: z.number().optional(),
  fragile: z.boolean().optional(),
  isNew: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  status: z.enum(['draft', 'active', 'archived']).optional(),
  seo: z.object({ title: z.string().optional(), description: z.string().optional() }).optional(),
  pricing: z
    .object({
      buyingPrice: z.number().min(0).max(10_000_000).nullable().optional(),
      inboundCost: z.number().min(0).max(10_000_000).nullable().optional(),
      isAdvertised: z.boolean().optional(),
      adCostOverride: z.number().min(0).max(10_000_000).nullable().optional(),
      profitTarget: z.number().min(-10_000_000).max(10_000_000).nullable().optional(),
    })
    .optional(),
});

const pricingMoney = z.coerce.number().min(0).max(10_000_000);
export const pricingSettingsSchema = z.object({
  packagingCost: pricingMoney,
  courierFee: pricingMoney,
  shippingChargedToCustomer: pricingMoney,
  returnFee: pricingMoney,
  returnRate: z.coerce
    .number()
    .min(0, 'Return rate cannot be below 0%.')
    .lt(0.9, 'Return rate must be below 90%.'),
  taxRate: z.coerce
    .number()
    .min(0, 'Govt tax cannot be below 0%.')
    .lt(0.5, 'Govt tax must be below 50%.')
    .optional()
    .default(0.04),
  adCostPerOrder: pricingMoney,
  organicAdShare: pricingMoney,
  defaultProfitTarget: pricingMoney,
  roundingStep: z.boolean(),
  currency: z.string().trim().min(1).max(8).optional().default('PKR'),
});

export const pricingCalculateSchema = z.object({
  buyingPrice: z.coerce.number().min(0).max(10_000_000),
  inboundCost: z.coerce.number().min(0).max(10_000_000).nullable().optional(),
  isAdvertised: z.boolean().optional(),
  adCostOverride: z.coerce.number().min(0).max(10_000_000).nullable().optional(),
  profitTarget: z.coerce.number().min(-10_000_000).max(10_000_000).nullable().optional(),
  sellingPrice: z.coerce.number().min(0).max(10_000_000).nullable().optional(),
  settings: z.record(z.any()).optional(),
});

export const homeSchema = z.object({
  announcement: z.string().max(180).optional(),
  whatsapp: z.string().max(20).optional(),
  nav: z.array(z.record(z.any())).optional(),
  sections: z.array(z.record(z.any())).optional(),
});

export const saleBannerSchema = z.object({
  enabled: z.boolean(),
  badge: z.string().trim().min(1).max(40),
  title: z.string().trim().min(1).max(80),
  subtitle: z.string().trim().max(160).optional().default(''),
  ctaLabel: z.string().trim().min(1).max(40),
  ctaHref: z.string().trim().min(1).max(200),
  endsAt: z.union([z.string().min(1), z.null()]).optional().nullable(),
  message: z.string().trim().max(180).optional().default(''),
});

/** Only site paths and http(s) links, so a banner can never run a script. */
const safeLink = z
  .string()
  .trim()
  .max(500)
  .regex(/^(\/(?!\/)|https?:\/\/)\S*$/i, 'Links must start with / or https://');
const optionalLink = z.union([z.literal(''), safeLink]).optional().default('');

const heroSlideSchema = z
  .object({
    id: z.string().trim().min(1).max(60),
    active: z.boolean().default(true),
    tone: z.enum(HERO_TONES).default('night'),
    badge: z.string().trim().max(40).optional().default(''),
    title: z.string().trim().max(60).optional().default(''),
    highlight: z.string().trim().max(60).optional().default(''),
    text: z.string().trim().max(180).optional().default(''),
    ctaLabel: z.string().trim().max(30).optional().default(''),
    ctaHref: optionalLink,
    points: z.array(z.string().trim().min(1).max(30)).max(3).optional().default([]),
    image: optionalLink,
    mobileImage: optionalLink,
    imageOnly: z.boolean().optional().default(false),
  })
  .refine((slide) => (slide.imageOnly ? slide.image : slide.title), {
    message: 'Each banner needs a title, or a photo when it is photo only.',
  });

export const heroSlidesSchema = z.object({
  slides: z
    .array(heroSlideSchema)
    .max(MAX_HERO_SLIDES)
    .refine((list) => new Set(list.map((item) => item.id)).size === list.length, { message: 'Banner ids must be unique.' }),
});

export const shippingSettingsSchema = z.object({
  freeAt: z.coerce.number().int().min(0).max(1_000_000),
  nearFee: z.coerce.number().int().min(0).max(100_000),
  farFee: z.coerce.number().int().min(0).max(100_000),
  nearCities: z
    .array(z.string().trim().min(1).max(60))
    .min(1)
    .max(40),
});

export const orderStatusSchema = z
  .object({
    status: z.enum(ORDER_STATUSES).optional(),
    paymentStatus: z.enum(['pending', 'partial', 'paid', 'failed', 'refunded']).optional(),
    advanceStatus: z.enum(['none', 'pending', 'verified', 'rejected']).optional(),
    trackingNumber: z.string().trim().max(80).optional(),
    courier: z.string().trim().max(80).optional(),
  })
  .refine(
    (value) =>
      value.status != null ||
      value.paymentStatus != null ||
      value.advanceStatus != null ||
      value.trackingNumber != null ||
      value.courier != null,
    { message: 'Provide at least one field to update.' }
  );

export const reviewSchema = z.object({
  name: z.string().trim().min(2).max(60),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(80).optional().default(''),
  text: z.string().trim().min(8).max(800),
  city: z.string().trim().max(60).optional().default(''),
});

export const adminReviewSchema = z.object({
  name: z.string().trim().min(2).max(60),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(80).optional().default(''),
  text: z.string().trim().min(8).max(800),
  city: z.string().trim().max(60).optional().default(''),
});

export const adminReviewUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(60).optional(),
    rating: z.number().int().min(1).max(5).optional(),
    title: z.string().trim().max(80).optional(),
    text: z.string().trim().min(8).max(800).optional(),
    city: z.string().trim().max(60).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, { message: 'Provide at least one field to update.' });

export const supportStartSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(10).max(20),
  body: z.string().trim().min(4).max(2000),
  publicId: z.string().trim().min(8).max(64).optional(),
});

export const supportReplySchema = z.object({
  body: z.string().trim().min(1).max(2000),
});

export const supportAdminStatusSchema = z.object({
  status: z.enum(['open', 'closed']).optional(),
  markRead: z.boolean().optional(),
});

/** A vendor on a product. Only the name is required, so it can be saved quickly at the market. */
/** A vendor on its own (Admin → Vendors), without one product's stock and price. */
export const vendorSchema = z.object({
  name: z.string().trim().min(2, 'Enter the vendor name.').max(80),
  phone: z.string().trim().max(20).optional().default(''),
  address: z.string().trim().max(300).optional().default(''),
  cards: z
    .array(z.object({ url: z.string().max(600).regex(/^https?:\/\//i) }))
    .max(6)
    .optional()
    .default([]),
});

export const productVendorSchema = z.object({
  vendorId: z.string().min(1).optional(),
  name: z
    .string()
    .trim()
    .min(2, 'Enter the vendor name.')
    .max(80),
  phone: z.string().trim().max(20).optional().default(''),
  address: z.string().trim().max(300).optional().default(''),
  stock: z.number().int().min(0).max(10_000_000).nullable().optional().default(null),
  price: z.number().positive().max(10_000_000).nullable().optional().default(null),
  cards: z
    .array(z.object({ url: z.string().max(600).regex(/^https?:\/\//i) }))
    .max(6)
    .optional()
    .default([]),
});
