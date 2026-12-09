/** Normalize Pakistani mobile numbers to 03XXXXXXXXX. */
export function normalizePhone(input) {
  let digits = String(input || "").replace(/[^\d]/g, "");
  if (digits.startsWith("92") && digits.length === 12) digits = `0${digits.slice(2)}`;
  if (digits.startsWith("3") && digits.length === 10) digits = `0${digits}`;
  return digits;
}

export function isPkMobile(value) {
  return /^03\d{9}$/.test(normalizePhone(value));
}

/** Convert 03XXXXXXXXX → 923XXXXXXXXX for wa.me links. */
export function toWhatsAppE164(input) {
  const local = normalizePhone(input);
  if (!isPkMobile(local)) return "";
  return `92${local.slice(1)}`;
}

export function whatsappChatUrl(phone, text = "") {
  const e164 = toWhatsAppE164(phone);
  if (!e164) return "";
  const base = `https://wa.me/${e164}`;
  const message = String(text || "").trim();
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
