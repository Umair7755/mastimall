/** What PostEx statuses mean for us. Pure functions, no database. */

/** Our short name for each status in the guide (3.15), keyed by letters only so spacing and case never matter. */
const PHASES = {
  unbooked: 'unbooked',
  booked: 'booked',
  pickedbypostex: 'picked',
  enroutetopostexwarehouse: 'enroute',
  postexwarehouse: 'warehouse',
  outfordelivery: 'out',
  attempted: 'attempted',
  deliveryunderreview: 'review',
  delivered: 'delivered',
  outforreturn: 'returning',
  returned: 'returned',
  unassignedbyme: 'unassigned',
  expired: 'expired',
  returnrequested: 'returning',
};

export const PHASE_LABELS = {
  unbooked: 'Label made, waiting for pickup',
  booked: 'Booked, waiting for pickup',
  picked: 'Picked up by PostEx',
  enroute: 'On the way to PostEx warehouse',
  warehouse: 'At PostEx warehouse',
  out: 'Out for delivery',
  attempted: 'Delivery attempted',
  review: 'Delivery under review',
  delivered: 'Delivered',
  returning: 'Coming back to us',
  returned: 'Returned to us',
  unassigned: 'Booking cancelled',
  expired: 'Booking expired',
};

/** What the customer reads for the same moment. */
const CUSTOMER_LABELS = {
  unbooked: 'Packed and waiting for the courier',
  booked: 'Packed and waiting for the courier',
  picked: 'Picked up by PostEx',
  enroute: 'On the way to the PostEx warehouse',
  warehouse: 'At the PostEx warehouse',
  out: 'Out for delivery',
  attempted: 'Delivery attempted',
  review: 'Delivery under review',
  delivered: 'Delivered',
  returning: 'Parcel is being returned',
  returned: 'Parcel returned',
};

/** Not collected yet: can still be cancelled. */
export const WAITING_PHASES = ['unbooked', 'booked'];
/** PostEx has the parcel. */
export const MOVING_PHASES = ['picked', 'enroute', 'warehouse', 'out', 'attempted', 'review', 'returning'];
/** Nothing more will happen: stop asking PostEx. */
export const CLOSED_PHASES = ['delivered', 'returned', 'unassigned', 'expired'];

const letters = (value) => String(value ?? '').toLowerCase().replace(/[^a-z]/g, '');

/** '' for a status we do not know: it is shown as PostEx wrote it and never changes an order. */
export function phaseOf(status) {
  const key = letters(status);
  if (PHASES[key]) return PHASES[key];
  // The live API puts a place inside these two: "En-Route to KARACHI warehouse", "At PostEx. LAHORE warehouse".
  if (/^enrouteto.*warehouse$/.test(key)) return 'enroute';
  if (/^atpostex.*warehouse$/.test(key)) return 'warehouse';
  return '';
}

/** The place inside such a status, or ''. */
function placeOf(status) {
  const match = String(status || '').match(/^(?:en-?\s*route to|at postex\.?)\s+(.+?)\s+warehouse$/i);
  return match && !/[{}]/.test(match[1]) && !/^postex$/i.test(match[1]) ? match[1].trim() : '';
}

function labelFrom(labels, phase, status) {
  const place = ['enroute', 'warehouse'].includes(phase) ? placeOf(status) : '';
  if (place) return phase === 'enroute' ? `On the way to the PostEx ${place} warehouse` : `At the PostEx ${place} warehouse`;
  return labels[phase] || status || '';
}

export const adminLabel = (phase, status) => labelFrom(PHASE_LABELS, phase, status);

export function isPostex(courier) {
  return /^post\s*-?\s*ex$/i.test(String(courier || '').trim());
}

const FORWARD = ['new', 'confirmed', 'packed', 'shipped', 'delivered'];

/**
 * The order status a PostEx phase leads to, or '' for no change. Only ever forward, and never out of
 * cancelled, returned or delivered: those are left for the admin to decide.
 */
export function nextOrderStatus(current, phase) {
  if (!FORWARD.includes(current) || current === 'delivered') return '';
  if (phase === 'returned') return 'returned';
  const target = phase === 'delivered' ? 'delivered' : MOVING_PHASES.includes(phase) ? 'shipped' : '';
  return target && FORWARD.indexOf(target) > FORWARD.indexOf(current) ? target : '';
}

/** PostEx times have no zone: they are Pakistan time. Anything unreadable or in the future gives null. */
export function parsePkTime(value) {
  const text = String(value ?? '').trim();
  const match = text.match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2})?)(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i);
  if (!match) return null;
  let zone = (match[3] || '+05:00').toUpperCase();
  if (/^[+-]\d{4}$/.test(zone)) zone = `${zone.slice(0, 3)}:${zone.slice(3)}`;
  const date = new Date(`${match[1]}T${match[2] || '12:00'}${zone}`);
  if (Number.isNaN(date.getTime()) || date.getTime() > Date.now() + 10 * 60 * 1000) return null;
  return date;
}

/** Fields that have held the time of a history row. The guide shows none, so every likely name is tried. */
const TIME_KEYS = ['modifiedDatetime', 'updatedAt', 'transactionStatusDate', 'statusDate', 'dateTime', 'createdAt', 'date'];

/**
 * The journey from PostEx's transactionStatusHistory, oldest first. A row without a time from PostEx gets
 * the moment we first saw it, but only when it is the single new row since an earlier check.
 */
export function readEvents(history, known = [], hadCheck = false) {
  const rows = (Array.isArray(history) ? history : [])
    .map((row) => ({
      code: String(row?.transactionStatusMessageCode ?? '').trim().slice(0, 10),
      message: String(row?.transactionStatusMessage ?? '').replace(/\s+/g, ' ').trim().slice(0, 200),
      at: TIME_KEYS.map((key) => parsePkTime(row?.[key])).find(Boolean) || null,
    }))
    .filter((row) => row.message)
    .slice(0, 60);
  if (rows.length > 1 && rows.every((row) => row.at)) return rows.sort((a, b) => a.at - b.at);

  const left = known.map((row) => ({ message: row.message, at: row.at || null, used: false }));
  const fresh = [];
  for (const row of rows) {
    const old = left.find((item) => !item.used && item.message === row.message);
    if (old) {
      old.used = true;
      row.at = row.at || old.at;
    } else fresh.push(row);
  }
  if (hadCheck && fresh.length === 1 && !fresh[0].at) fresh[0].at = new Date();
  return rows;
}

/** PostEx's stock phrases in plain words. Anything more specific (a city, a reason) is kept as written. */
export function friendlyEvent(message) {
  const key = letters(message);
  if (key === 'atmerchantswarehouse' || key === 'atmerchantwarehouse') return 'Packed and waiting for the courier';
  if (key === 'atpostexwarehouse') return 'At the PostEx warehouse';
  if (key === 'packageonroot' || key === 'packageonroute') return 'Out for delivery';
  if (key === 'returned') return 'Parcel returned';
  return String(message || '').replace(/^attempt made\s*:?\s*/i, 'Delivery attempted: ').replace(/:\s*$/, '');
}

/** Courier journey for the shopper's order page. Never carries fees, COD notes or our own remarks. */
export function publicTracking(order) {
  const shipping = order?.shipping || {};
  const postex = shipping.postex;
  if (!isPostex(shipping.courier) || !shipping.trackingNumber || !postex || order.status === 'cancelled') return null;
  if (postex.trackingNumber !== shipping.trackingNumber) return null;
  if (['unassigned', 'expired'].includes(postex.phase)) return null;
  const label = labelFrom(CUSTOMER_LABELS, postex.phase, postex.status);
  if (!label) return null;
  return {
    phase: postex.phase || '',
    label,
    events: (postex.events || []).map((event) => ({ text: friendlyEvent(event.message), at: event.at || null })),
    updatedAt: postex.syncedAt || null,
  };
}
