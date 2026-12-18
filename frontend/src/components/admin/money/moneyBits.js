/** Shared bits for Admin → Money. */
export const ACCOUNTS = [
  { id: "cash", label: "Cash in hand", short: "Cash" },
  { id: "bank", label: "Bank", short: "Bank" },
  { id: "jazzcash", label: "JazzCash", short: "JazzCash" },
  { id: "easypaisa", label: "EasyPaisa", short: "EasyPaisa" },
];

export const ACCOUNT_LABEL = Object.fromEntries(ACCOUNTS.map((a) => [a.id, a.label]));

export const KINDS = [
  { id: "expense", label: "Expense", hint: "Fuel, packing, rent…", sign: "out" },
  { id: "capital", label: "Capital", hint: "Money you put into the business", sign: "in" },
  { id: "income", label: "Other income", hint: "Shop cash sale, anything else", sign: "in" },
  { id: "withdrawal", label: "Withdrawal", hint: "Money you took out for yourself", sign: "out" },
  { id: "transfer", label: "Transfer", hint: "Move money, e.g. bank → cash", sign: "move" },
];

export const KIND_LABEL = {
  ...Object.fromEntries(KINDS.map((k) => [k.id, k.label])),
  courier: "Courier payment",
  online: "Online payment",
};

/** Today in Pakistan, YYYY-MM-DD. */
export function pkToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
}

function shift(day, days) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Quick date ranges for the Money page. */
export function presetRange(id) {
  const today = pkToday();
  if (id === "today") return { from: today, to: today };
  if (id === "week") {
    const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
    return { from: shift(today, -weekday), to: today };
  }
  if (id === "last-month") {
    const firstThis = `${today.slice(0, 7)}-01`;
    const lastPrev = shift(firstThis, -1);
    return { from: `${lastPrev.slice(0, 7)}-01`, to: lastPrev };
  }
  if (id === "year") return { from: `${today.slice(0, 4)}-01-01`, to: today };
  return { from: `${today.slice(0, 7)}-01`, to: today };
}

export const PRESETS = [
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "last-month", label: "Last month" },
  { id: "year", label: "This year" },
];

export function niceDate(day) {
  if (!day) return "";
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
