import { MallEvent } from '../models/MallEvent.js';
import { MallVisit } from '../models/MallVisit.js';
import { Product } from '../models/Product.js';
import { karachiDayKey } from './analyticsDay.js';

/* ---------- reading the request ---------- */

/** Phone / tablet / desktop, OS and browser from the User-Agent. In-app browsers (Instagram, Facebook) are named. */
export function parseDevice(ua = '') {
  const s = String(ua);
  const tablet = /iPad|Tablet|(Android(?!.*Mobile))/i.test(s);
  const mobile = !tablet && /Mobi|iPhone|Android/i.test(s);
  const os = /Android/i.test(s)
    ? 'Android'
    : /iPhone|iPad|iPod/i.test(s)
      ? 'iOS'
      : /Windows/i.test(s)
        ? 'Windows'
        : /Mac OS X|Macintosh/i.test(s)
          ? 'Mac'
          : /Linux|CrOS/i.test(s)
            ? 'Linux'
            : '';
  const browser = /Instagram/i.test(s)
    ? 'Instagram app'
    : /FBAN|FBAV|FB_IAB/i.test(s)
      ? 'Facebook app'
      : /TikTok|musical_ly|BytedanceWebview/i.test(s)
        ? 'TikTok app'
        : /SamsungBrowser/i.test(s)
          ? 'Samsung'
          : /Edg\//i.test(s)
            ? 'Edge'
            : /OPR\/|Opera/i.test(s)
              ? 'Opera'
              : /Firefox|FxiOS/i.test(s)
                ? 'Firefox'
                : /Chrome|CriOS/i.test(s)
                  ? 'Chrome'
                  : /Safari/i.test(s)
                    ? 'Safari'
                    : '';
  return { device: tablet ? 'tablet' : mobile ? 'phone' : s ? 'computer' : '', os, browser };
}

export function looksLikeBot(ua = '') {
  return /bot|crawl|spider|slurp|preview|lighthouse|headless|facebookexternalhit|whatsapp\/|curl|wget|python|axios/i.test(String(ua));
}

const SOURCE_HOSTS = [
  [/instagram\./i, 'Instagram'],
  [/(^|\.)facebook\.|(^|\.)fb\.|fb\.com|messenger\./i, 'Facebook'],
  [/whatsapp\.|wa\.me/i, 'WhatsApp'],
  [/tiktok\./i, 'TikTok'],
  [/youtube\.|youtu\.be/i, 'YouTube'],
  [/google\./i, 'Google'],
  [/bing\.|yahoo\.|duckduckgo\./i, 'Other search'],
  [/daraz\./i, 'Daraz'],
];

const UTM_NAMES = {
  ig: 'Instagram',
  instagram: 'Instagram',
  fb: 'Facebook',
  facebook: 'Facebook',
  meta: 'Facebook',
  wa: 'WhatsApp',
  whatsapp: 'WhatsApp',
  tiktok: 'TikTok',
  google: 'Google',
  youtube: 'YouTube',
};

/**
 * Where this visitor came from. Order: ad tags in the link (utm_source, fbclid, gclid), then the
 * in-app browser (Instagram / Facebook / TikTok apps), then the referring site, else "Direct".
 */
export function classifySource({ landing = '', referrer = '', ua = '', ownHost = '' }) {
  let params;
  try {
    params = new URL(landing, 'https://x.local').searchParams;
  } catch {
    params = new URLSearchParams();
  }
  const utm = (params.get('utm_source') || '').trim().toLowerCase();
  const campaign = (params.get('utm_campaign') || '').trim().slice(0, 100);
  if (utm) return { source: UTM_NAMES[utm] || utm.slice(0, 40), campaign };
  if (params.get('gclid')) return { source: 'Google Ads', campaign };
  if (params.get('fbclid')) {
    if (/Instagram/i.test(ua)) return { source: 'Instagram', campaign };
    return { source: 'Facebook', campaign };
  }
  if (/Instagram/i.test(ua)) return { source: 'Instagram', campaign };
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return { source: 'Facebook', campaign };
  if (/TikTok|musical_ly|BytedanceWebview/i.test(ua)) return { source: 'TikTok', campaign };
  let host = '';
  try {
    host = new URL(referrer).hostname.replace(/^www\./, '');
  } catch {
    host = '';
  }
  if (!host || (ownHost && host.endsWith(ownHost))) return { source: 'Direct', campaign };
  for (const [pattern, name] of SOURCE_HOSTS) if (pattern.test(host)) return { source: name, campaign };
  return { source: host.slice(0, 40), campaign };
}

/** City from the host's geo headers. On Vercel the store's middleware copies them into x-mm-*. */
export function geoFrom(req) {
  const read = (name) => {
    const raw = req.get(`x-mm-${name}`) || req.get(`x-vercel-ip-${name}`) || '';
    try {
      return decodeURIComponent(raw).slice(0, 60);
    } catch {
      return raw.slice(0, 60);
    }
  };
  return { city: read('city'), region: read('country-region'), country: read('country').slice(0, 4) };
}

/* ---------- saving ---------- */

const RESERVED_FIRST = new Set(['account', 'admin', 'age', 'api', 'budget', 'cart', 'checkout', 'for', 'order', 'play', 'reviews', 'sales', 'search', 'track', 'wishlist']);

function clean(value, max) {
  return String(value ?? '').trim().slice(0, max);
}

/** What a page path means: a product, a search, checkout, or just a page. */
async function describePage(path) {
  const [pathname, search = ''] = path.split('?');
  const parts = pathname.split('/').filter(Boolean);
  if (parts[0] === 'search') {
    return { type: 'search', query: clean(new URLSearchParams(search).get('q'), 100) };
  }
  if (parts[0] === 'checkout') return { type: 'checkout' };
  if (parts.length === 3 && !RESERVED_FIRST.has(parts[0])) {
    const product = await Product.findOne({ slug: parts[2] }).select('_id title').lean();
    if (product) return { type: 'product', productId: product._id, title: clean(product.title, 200) };
  }
  return { type: 'page' };
}

/**
 * Save a batch of browser events for one visitor and keep that day's visit row up to date
 * (pages seen, last seen, source / device / city on the first hit of the day).
 */
export async function saveEvents({ visitorId, guestId, userId, events, req }) {
  const ua = req.get('user-agent') || '';
  const now = Date.now();
  const rows = [];
  for (const raw of events.slice(0, 25)) {
    const type = clean(raw?.type, 20);
    // Never trust the browser's clock more than a few minutes either way.
    const t = Number(raw?.t);
    const at = new Date(Number.isFinite(t) && Math.abs(now - t) < 10 * 60 * 1000 ? t : now);
    const path = clean(raw?.path, 300) || '/';
    if (path.startsWith('/admin')) continue;
    if (type === 'page') {
      const meaning = await describePage(path);
      rows.push({ visitorId, day: karachiDayKey(at), at, userId, path, title: clean(raw?.title, 200), ...meaning });
    } else if (type === 'add_cart' || type === 'remove_cart') {
      const productId = /^[a-f0-9]{24}$/i.test(String(raw?.productId || '')) ? raw.productId : null;
      rows.push({ visitorId, day: karachiDayKey(at), at, userId, type, path, productId, title: clean(raw?.title, 200), qty: Math.max(0, Math.min(99, Number(raw?.qty) || 1)) });
    } else if (type === 'checkout_phone') {
      rows.push({ visitorId, day: karachiDayKey(at), at, userId, type, path });
    }
  }
  if (!rows.length) return 0;
  await MallEvent.insertMany(rows, { ordered: false });

  // One visit row per day touched (almost always just today).
  const byDay = new Map();
  for (const row of rows) byDay.set(row.day, (byDay.get(row.day) || []).concat(row));
  const first = events.find((e) => e?.landing) || {};
  const { device, os, browser } = parseDevice(ua);
  const { source, campaign } = classifySource({ landing: clean(first.landing, 300), referrer: clean(first.referrer, 300), ua, ownHost: clean(req.get('x-forwarded-host') || req.get('host'), 100).replace(/:\d+$/, '').replace(/^www\./, '') });
  const geo = geoFrom(req);
  for (const [day, list] of byDay) {
    const pages = list.filter((r) => r.type === 'page' || r.type === 'product' || r.type === 'search' || r.type === 'checkout');
    const last = list[list.length - 1];
    const firstPage = pages[0];
    await MallVisit.updateOne(
      { visitorId, day },
      {
        $setOnInsert: { visitorId, day },
        $set: {
          lastSeenAt: last.at,
          ...(pages.length ? { path: pages[pages.length - 1].path.slice(0, 200) } : {}),
          ...(userId ? { userId } : {}),
          ...(guestId ? { guestId } : {}),
        },
        $inc: { pages: pages.length },
      },
      { upsert: true }
    );
    // Source, device and city: only filled once per day, from the first batch that has them.
    await MallVisit.updateOne(
      { visitorId, day, source: { $in: ['', null] } },
      {
        $set: {
          source,
          campaign,
          referrer: clean(first.referrer, 200),
          landing: clean(first.landing, 300) || (firstPage ? firstPage.path : ''),
          device,
          os,
          browser,
          ...geo,
        },
      }
    );
  }
  return rows.length;
}

/** A server-side event (sign-in, order), written straight away. */
export async function logServerEvent({ visitorId, userId = null, type, path = '', title = '', value = 0, ref = '' }) {
  if (!visitorId) return;
  const at = new Date();
  const day = karachiDayKey(at);
  try {
    await MallEvent.create({ visitorId, day, at, userId, type, path, title: clean(title, 200), value, ref: clean(ref, 40) });
    await MallVisit.updateOne(
      { visitorId, day },
      { $setOnInsert: { visitorId, day }, $set: { lastSeenAt: at, ...(userId ? { userId } : {}) } },
      { upsert: true }
    );
  } catch {
    // Tracking must never break a sign-in or an order.
  }
}

/** Once we know who a browser belongs to, put their name on everything it did before (last 90 days). */
export async function linkVisitor(visitorId, userId) {
  if (!visitorId || !userId) return;
  try {
    await Promise.all([
      MallVisit.updateMany({ visitorId, userId: null }, { $set: { userId } }),
      MallEvent.updateMany({ visitorId, userId: null }, { $set: { userId } }),
    ]);
  } catch {
    // never block the caller
  }
}
