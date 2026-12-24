import mongoose from 'mongoose';
import { MallCustomer } from '../models/MallCustomer.js';
import { normalizePhone } from './phone.js';

/**
 * Customer profile photos for the admin panel.
 *
 * Photos are stored on the customer as a data URL (up to ~150 KB) or a Google photo link.
 * Admin lists never carry the photo itself: they get a small link to
 * GET /admin/customers/:id/avatar, which the browser loads (and caches) on its own.
 */

const DATA_URL = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;

export function avatarUrlFor(id, stamp) {
  const version = stamp ? new Date(stamp).getTime() || 0 : 0;
  return `/api/admin/customers/${id}/avatar?v=${version}`;
}

/** Decode a stored photo: { type, body } for a data URL, { redirect } for a web link, or null. */
export function decodeAvatar(value) {
  const text = String(value || '');
  const match = DATA_URL.exec(text);
  if (match) return { type: `image/${match[1]}`, body: Buffer.from(match[2], 'base64') };
  if (/^https:\/\/[^\s"'<>]+$/i.test(text)) return { redirect: text };
  return null;
}

function phoneVariants(phone) {
  const local = normalizePhone(phone);
  if (!local) return [];
  const out = new Set([String(phone).trim(), local]);
  if (/^03\d{9}$/.test(local)) {
    out.add(`92${local.slice(1)}`);
    out.add(`+92${local.slice(1)}`);
  }
  return [...out].filter(Boolean);
}

/**
 * Look up which of these customers (by account id, or by phone for guest rows) have a photo.
 * Returns { byId(id), byPhone(phone) } → { url, id } (both '' when there is no photo).
 * Only _id, phone and updatedAt are read — never the photo data.
 */
export async function avatarLookup({ ids = [], phones = [] } = {}) {
  const idList = [...new Set(ids.map((id) => String(id || '')).filter((id) => mongoose.isValidObjectId(id)))];
  const phoneList = [...new Set(phones.flatMap((phone) => phoneVariants(phone)))];
  const byId = new Map();
  const byPhone = new Map();
  if (idList.length || phoneList.length) {
    const or = [];
    if (idList.length) or.push({ _id: { $in: idList } });
    if (phoneList.length) or.push({ phone: { $in: phoneList } });
    const rows = await MallCustomer.find({ $or: or, avatar: { $nin: [null, ''] } })
      .select('_id phone updatedAt')
      .sort({ updatedAt: -1 })
      .lean();
    for (const row of rows) {
      const hit = { url: avatarUrlFor(row._id, row.updatedAt), id: String(row._id) };
      byId.set(hit.id, hit);
      const key = normalizePhone(row.phone);
      // Newest account wins when two share a phone.
      if (key && !byPhone.has(key)) byPhone.set(key, hit);
    }
  }
  const none = { url: '', id: '' };
  return {
    byId: (id) => (id ? byId.get(String(id)) || none : none),
    byPhone: (phone) => byPhone.get(normalizePhone(phone)) || none,
  };
}

/**
 * Add `avatarUrl` and `accountId` to each item. `pick(item)` returns { id, phone }:
 * rows linked to an account use that account only; the phone is for guest rows.
 */
export async function withAvatars(items, pick) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length) return list;
  const keys = list.map((item) => pick(item) || {});
  const lookup = await avatarLookup({
    ids: keys.map((key) => key.id).filter(Boolean),
    phones: keys.map((key) => key.phone).filter(Boolean),
  });
  return list.map((item, index) => {
    const key = keys[index];
    const hit = key.id ? lookup.byId(key.id) : key.phone ? lookup.byPhone(key.phone) : { url: '', id: '' };
    // accountId: the account the photo belongs to, so admin can open that user's page from a guest row.
    return { ...item, avatarUrl: hit.url, accountId: key.id ? String(key.id) : hit.id };
  });
}
