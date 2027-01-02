import crypto from 'node:crypto';
import { env } from '../../config/env.js';

/**
 * Who a request limit counts. Shoppers reach this API through the store's own server, so req.ip is the same
 * for all of them and one busy evening would lock everybody out. The store therefore sends the shopper's
 * address in x-mm-shopper-ip, signed with the secret both servers share (see frontend/src/middleware.js).
 * Without a valid signature (the mobile app, direct calls, a forged header) the connection's address counts.
 */
const PREFIX = 'mastimall-shopper-ip:';

function signed(ip, signature) {
  if (!env.revalidateSecret || !ip || !/^[a-f0-9]{64}$/.test(signature)) return false;
  const expected = crypto.createHmac('sha256', env.revalidateSecret).update(PREFIX + ip).digest();
  return crypto.timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}

/** One home line owns a whole IPv6 /64, so count that instead of each address in it. */
function network(ip) {
  if (!ip.includes(':') || /^::ffff:\d/i.test(ip)) return ip;
  const [head, tail] = ip.split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const full = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return full.slice(0, 4).map((part) => parseInt(part, 16).toString(16)).join(':');
}

export function shopperKey(req) {
  const ip = String(req.get('x-mm-shopper-ip') || '');
  return network(signed(ip, String(req.get('x-mm-shopper-sig') || '')) ? ip : String(req.ip || 'unknown'));
}
