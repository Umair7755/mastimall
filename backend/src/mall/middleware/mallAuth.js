import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { MallCustomer } from '../models/MallCustomer.js';

const COOKIE = 'mall_token';

function mallSecret() {
  return `${env.jwtSecret}:mall`;
}

export function signMallToken(customer) {
  return jwt.sign({ sub: String(customer._id), aud: 'mall', role: customer.role }, mallSecret(), {
    expiresIn: '30d',
  });
}

export function readMallToken(req) {
  const header = req.headers.authorization || '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7) : null;
  return bearer || req.cookies?.[COOKIE] || null;
}

export function verifyMallToken(token) {
  const payload = jwt.verify(token, mallSecret());
  if (payload.aud !== 'mall') {
    const error = new Error('Invalid token');
    throw error;
  }
  return payload;
}

export function setMallCookie(res, token) {
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 30 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearMallCookie(res) {
  res.clearCookie(COOKIE, { path: '/' });
}

export function optionalMallAuth(req, _res, next) {
  const token = readMallToken(req);
  if (!token) return next();
  try {
    const payload = verifyMallToken(token);
    req.mallUserId = payload.sub;
    req.mallRole = payload.role;
  } catch {
    /* guest */
  }
  next();
}

export function requireMallAuth(req, res, next) {
  const token = readMallToken(req);
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  try {
    const payload = verifyMallToken(token);
    req.mallUserId = payload.sub;
    req.mallRole = payload.role;
    req.mallTokenIssuedAt = payload.iat ? payload.iat * 1000 : 0;
  } catch {
    return res.status(401).json({ error: 'Session expired. Log in again.' });
  }
  // Admin sessions are checked in requireMallAdmin. A shopper's new password signs their old devices out.
  if (req.mallRole === 'admin') return next();
  MallCustomer.exists({ _id: req.mallUserId, passwordChangedAt: { $gt: new Date(req.mallTokenIssuedAt + 1000) } })
    .then((changed) => {
      if (!changed) return next();
      clearMallCookie(res);
      return res.status(401).json({ error: 'Session expired. Log in again.' });
    })
    .catch(next);
}

export function requireMallAdmin(req, res, next) {
  const configured = process.env.MALL_ADMIN_TOKEN;
  const header = req.headers['x-mall-admin-token'];
  if (configured && header && header === configured) return next();

  requireMallAuth(req, res, () => {
    if (req.mallRole !== 'admin') return res.status(403).json({ error: 'Admin only' });
    // The token alone is not enough: the account must still be an admin, and the session must be newer
    // than the last password change (changing the password logs every old admin session out).
    MallCustomer.findById(req.mallUserId)
      .select('role passwordChangedAt')
      .lean()
      .then((account) => {
        if (!account || account.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
        const changed = account.passwordChangedAt ? new Date(account.passwordChangedAt).getTime() : 0;
        // JWT times are whole seconds: allow the same second as the change.
        if (changed && req.mallTokenIssuedAt + 1000 < changed) {
          clearMallCookie(res);
          return res.status(401).json({ error: 'Session expired. Log in again.' });
        }
        next();
      })
      .catch(next);
  });
}
