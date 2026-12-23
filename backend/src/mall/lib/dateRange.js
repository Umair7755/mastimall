/** Admin list date filters: `?from=YYYY-MM-DD&to=YYYY-MM-DD`, whole days in Pakistan time (UTC+5, no DST). */
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function validDay(value) {
  const text = String(value || '');
  if (!DAY.test(text)) return '';
  // Noon UTC is the same calendar day everywhere, so 2026-02-31 (rolled to March) is caught here.
  const date = new Date(`${text}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text ? text : '';
}

/** null when no dates were given (= all time). One date alone means that single day. */
export function readDateRange(query = {}) {
  let from = validDay(query.from);
  let to = validDay(query.to);
  if (!from && !to) return null;
  from = from || to;
  to = to || from;
  if (from > to) [from, to] = [to, from];
  return {
    from,
    to,
    start: new Date(`${from}T00:00:00.000+05:00`),
    end: new Date(`${to}T23:59:59.999+05:00`),
  };
}

/** Mongo filter on a date field, or {} for all time. */
export function dateMatch(query, field = 'createdAt') {
  const range = readDateRange(query);
  return range ? { [field]: { $gte: range.start, $lte: range.end } } : {};
}

/** Start of today in Pakistan, whatever time zone the server runs in. */
export function karachiTodayStart() {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date());
  return new Date(`${day}T00:00:00.000+05:00`);
}
