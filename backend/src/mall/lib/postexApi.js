import { env } from '../../config/env.js';
import { HttpError } from '../../utils/httpError.js';

/**
 * PostEx Merchant API (Merchant API Integration Guide, checked against the live API on 2026-12-29). Only talks HTTP: what the answers mean for our
 * orders is decided in postex.js.
 *
 * The guide prints two addresses with "/service/…" (shipper advice). Those answer 404; every address
 * lives under "/services/…".
 */

/**
 * kind:
 * - setup: no token, or PostEx refused it
 * - rejected: PostEx read the request and said no, so nothing was created or changed
 * - notfound: PostEx does not know this tracking number
 * - uncertain: timeout, network or server error. The request may still have gone through.
 */
export class PostexError extends HttpError {
  constructor(kind, message) {
    super(kind === 'rejected' ? 400 : kind === 'notfound' ? 404 : kind === 'setup' ? 503 : 502, message, `POSTEX_${kind.toUpperCase()}`);
    this.name = 'PostexError';
    this.kind = kind;
  }
}

export function postexConfigured() {
  return Boolean(env.postex.token);
}

const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);

/** Error text safe to show. PostEx error pages carry a Java stack trace in "trace": never pass that on. */
function messageOf(data) {
  return clean(data?.statusMessage || data?.message || data?.error);
}

function failure(status, data) {
  const message = messageOf(data);
  if (status === 401 || status === 403 || /token|unauthori[sz]ed/i.test(message)) {
    return new PostexError('setup', 'PostEx did not accept the API token. Check POSTEX_API_TOKEN on the server.');
  }
  if (status === 404) return new PostexError('notfound', `PostEx: ${message || 'not found'}`);
  if (status >= 400 && status < 500) return new PostexError('rejected', `PostEx said no: ${message || `error ${status}`}`);
  return new PostexError('uncertain', `PostEx is having a problem right now${message ? ` (${message})` : ''}. Try again in a few minutes.`);
}

async function call(method, path, { query, body, pdf = false, timeoutMs = 20000 } = {}) {
  if (!postexConfigured()) {
    throw new PostexError('setup', 'PostEx is not connected yet. Add POSTEX_API_TOKEN to the backend settings.');
  }
  const url = new URL(`${env.postex.baseUrl}/${path}`);
  for (const [key, value] of Object.entries(query || {})) if (value != null && value !== '') url.searchParams.set(key, String(value));

  let response;
  let raw;
  try {
    response = await fetch(url, {
      method,
      headers: {
        token: env.postex.token,
        accept: pdf ? 'application/pdf, application/json' : 'application/json',
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'error',
    });
    raw = Buffer.from(await response.arrayBuffer());
  } catch {
    throw new PostexError('uncertain', 'PostEx did not answer in time. Check your internet or try again in a few minutes.');
  }

  if (pdf && response.ok && raw.subarray(0, 5).toString('latin1') === '%PDF-') return raw;

  let data = null;
  try {
    data = JSON.parse(raw.toString('utf8'));
  } catch {
    data = null;
  }
  if (!response.ok) throw failure(response.status, data);
  // Many PostEx errors come as HTTP 200 with the real code inside the body.
  const code = Number(data?.statusCode);
  if (data && Number.isFinite(code) && code !== 200) throw failure(code, data);
  if (pdf) throw new PostexError('rejected', messageOf(data) ? `PostEx: ${messageOf(data)}` : 'PostEx did not return a PDF.');
  if (!data) throw new PostexError('uncertain', 'PostEx sent an answer we could not read. Try again in a few minutes.');
  return data;
}

const list = (value) => (Array.isArray(value) ? value : []);
/** Some lists wrap each parcel in { trackingResponse, trackingNumber }, some do not. */
const unwrap = (row) => ({ ...(row?.trackingResponse || row || {}), trackingNumber: row?.trackingNumber || row?.trackingResponse?.trackingNumber || '' });

export const postexApi = {
  async cities() {
    return list((await call('GET', 'v2/get-operational-city')).dist);
  },
  /** Types on the live API: 1 return, 2 pickup, 3 default. The plain list is not promised to hold all of them. */
  async addresses() {
    const lists = await Promise.all([undefined, 1, 2].map((addressTypeId) => call('GET', 'v1/get-merchant-address', { query: { addressTypeId } })));
    return lists.flatMap((data) => list(data.dist));
  },
  async createOrder(payload) {
    return (await call('POST', 'v3/create-order', { body: payload, timeoutMs: 30000 })).dist || {};
  },
  async track(trackingNumber, timeoutMs) {
    return (await call('GET', `v1/track-order/${encodeURIComponent(trackingNumber)}`, { timeoutMs })).dist || {};
  },
  /** Dates are YYYY-MM-DD. The guide says orderStatusID / fromDate / toDate; the live API wants these names. */
  async listOrders(fromDate, toDate) {
    const data = await call('GET', 'v1/get-all-order', {
      query: { orderStatusId: 0, startDate: fromDate, endDate: toDate },
      timeoutMs: 30000,
    });
    if (!Array.isArray(data.dist)) throw new PostexError('uncertain', 'PostEx did not return its order list.');
    return data.dist.map(unwrap);
  },
  async cancel(trackingNumber) {
    return call('PUT', 'v1/cancel-order', { body: { trackingNumber } });
  },
  /** At most 10 per PDF (PostEx limit). */
  async labels(trackingNumbers) {
    return call('GET', 'v1/get-invoice', { query: { trackingNumbers: trackingNumbers.join(',') }, pdf: true, timeoutMs: 45000 });
  },
  async loadSheet(trackingNumbers, pickupAddress) {
    return call('POST', 'v2/generate-load-sheet', {
      body: { trackingNumbers, ...(pickupAddress ? { pickupAddress } : {}) },
      pdf: true,
      timeoutMs: 45000,
    });
  },
  /** statusId: 1 = return the parcel to us, 2 = try the delivery again. */
  async saveAdvice(trackingNumber, statusId, remarks) {
    return call('PUT', 'v2/save-shipper-advice', { body: { trackingNumber, statusId, remarks } });
  },
  async advice(trackingNumber) {
    const { dist } = await call('GET', `v1/get-shipper-advice/${encodeURIComponent(trackingNumber)}`);
    const rows = Array.isArray(dist) ? dist : dist ? [dist] : [];
    return rows.flatMap((row) => (Array.isArray(row?.trackingResponse) ? row.trackingResponse : row?.remarks ? [row] : []));
  },
  async paymentStatus(trackingNumber) {
    return (await call('GET', `v1/payment-status/${encodeURIComponent(trackingNumber)}`)).dist || {};
  },
};
