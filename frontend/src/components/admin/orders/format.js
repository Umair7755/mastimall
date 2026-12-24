import { pkToday } from "@/components/admin/DateRangeFilter";

/** Labels and colours shared by Admin → Orders (table and order panel). */

export const STATUSES = ["new", "confirmed", "packed", "shipped", "delivered", "cancelled", "returned"];

export function tone(status) {
  if (status === "delivered") return "green";
  if (status === "cancelled" || status === "returned") return "rose";
  if (status === "shipped" || status === "packed") return "indigo";
  if (status === "confirmed") return "amber";
  return "slate";
}

export function paymentLabel(method) {
  if (method === "jazzcash") return "JazzCash";
  if (method === "easypaisa") return "EasyPaisa";
  if (method === "cod") return "Cash on delivery";
  if (method === "bank") return "Bank transfer";
  return method || "—";
}

export function paymentTone(method) {
  if (method === "jazzcash") return "rose";
  if (method === "easypaisa") return "green";
  return "slate";
}

export function statusLabel(status) {
  if (status === "new") return "New";
  if (status === "confirmed") return "Confirmed";
  if (status === "packed") return "Packed";
  if (status === "shipped") return "Shipped";
  if (status === "delivered") return "Delivered";
  if (status === "cancelled") return "Cancelled";
  if (status === "returned") return "Returned";
  return status;
}

export function advanceLabel(plan) {
  if (!plan || plan === "none") return "COD";
  return `Advance ${plan}%`;
}

export function advanceTone(plan) {
  if (plan === "100") return "green";
  if (plan === "50") return "indigo";
  if (plan === "25") return "amber";
  return "slate";
}

export function advanceStatusLabel(status) {
  if (status === "verified") return "Advance verified";
  if (status === "rejected") return "Advance rejected";
  if (status === "pending") return "Advance pending";
  return "";
}

export function advanceStatusTone(status) {
  if (status === "verified") return "green";
  if (status === "rejected") return "rose";
  return "amber";
}

/** "Today, 3:12 pm" / "Yesterday, 9:05 am" / "Mon 21 Dec, 4:40 pm" in Pakistan time. */
export function placedAt(value) {
  if (!value) return "";
  const date = new Date(value);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(date);
  const time = date.toLocaleTimeString("en-PK", { timeZone: "Asia/Karachi", hour: "numeric", minute: "2-digit" });
  const today = pkToday();
  const yesterday = new Date(`${today}T12:00:00Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  if (day === today) return `Today, ${time}`;
  if (day === yesterday.toISOString().slice(0, 10)) return `Yesterday, ${time}`;
  const sameYear = day.slice(0, 4) === today.slice(0, 4);
  const dateText = date.toLocaleDateString("en-PK", {
    timeZone: "Asia/Karachi",
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  });
  return `${dateText}, ${time}`;
}

export const telHref = (phone) => `tel:${String(phone || "").replace(/[^\d+]/g, "")}`;

/**
 * Where the money of an order stands, in one short label. Courier cash-on-delivery is settled from
 * Finance (recording a courier payment marks its orders paid), so admins never mark COD paid by hand.
 */
export function moneyState(order) {
  const pay = order?.payment || {};
  const hasAdvance = (pay.advancePlan || "none") !== "none";
  if (order?.settlement?.batch) {
    return { key: "settled", label: "Settled", tone: "green", hint: `Courier paid us${order.settlement.date ? ` on ${order.settlement.date}` : ""} (recorded in Finance)` };
  }
  if (pay.status === "paid") return { key: "paid", label: "Paid", tone: "green", hint: "Fully paid" };
  if (order?.status === "cancelled" || order?.status === "returned") return { key: "none", label: "", tone: "slate", hint: "" };
  if (hasAdvance && pay.advanceStatus === "pending") {
    return { key: "check", label: "Check receipt", tone: "amber", hint: "Open the order to see the advance receipt, then verify or reject it" };
  }
  if (hasAdvance && pay.advanceStatus === "rejected") return { key: "rejected", label: "Adv rejected", tone: "rose", hint: "Advance receipt was rejected" };
  if (order?.status === "shipped" || order?.status === "delivered") {
    return { key: "courier", label: "With courier", tone: "amber", hint: "The courier holds the cash. It settles by itself when you record the courier payment in Finance." };
  }
  if (hasAdvance && pay.advanceStatus === "verified") return { key: "advance", label: "Adv verified", tone: "green", hint: "Advance received and checked" };
  return { key: "unpaid", label: "Unpaid", tone: "slate", hint: "Customer pays on delivery. It settles from Finance once the courier pays us." };
}
