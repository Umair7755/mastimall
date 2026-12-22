import { HttpError } from '../../utils/httpError.js';

const ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);

/** The Google client id for this store (GOOGLE_CLIENT_ID on the server). */
export function googleClientId() {
  return String(process.env.GOOGLE_CLIENT_ID || '').trim();
}

/**
 * Every client id a Google ID token may be made for: the website's, plus the mobile app's
 * Android / iOS client ids (GOOGLE_APP_CLIENT_IDS, comma separated). All are public ids.
 */
export function googleAudiences() {
  const extra = String(process.env.GOOGLE_APP_CLIENT_IDS || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  return new Set([googleClientId(), ...extra].filter(Boolean));
}

/**
 * Check a Google sign-in credential (an ID token from One Tap or the Google button) with Google itself,
 * and make sure it was made for this store. Returns the verified name, email, photo and Google id.
 */
export async function verifyGoogleCredential(credential) {
  const audiences = googleAudiences();
  if (!googleClientId()) throw new HttpError(503, 'Google sign-in is not set up yet.', 'GOOGLE_OFF');
  if (!credential || credential.length > 4096) throw new HttpError(400, 'Google sign-in failed. Please try again.');
  let info;
  try {
    const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`tokeninfo ${res.status}`);
    info = await res.json();
  } catch {
    throw new HttpError(401, 'Google sign-in failed. Please try again.', 'GOOGLE_BAD');
  }
  const fresh = Number(info.exp) * 1000 > Date.now();
  const verified = info.email_verified === true || info.email_verified === 'true';
  if (!audiences.has(info.aud) || !ISSUERS.has(info.iss) || !fresh || !verified || !info.email || !info.sub) {
    throw new HttpError(401, 'Google sign-in failed. Please try again.', 'GOOGLE_BAD');
  }
  return {
    sub: String(info.sub),
    email: String(info.email).toLowerCase().trim(),
    name: String(info.name || info.given_name || '').trim().slice(0, 80),
    picture: String(info.picture || '').slice(0, 500),
  };
}
