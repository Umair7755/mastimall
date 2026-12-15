/** Small helpers shared by the /reviews page cards. */
export function initials(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "M";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0].slice(0, 1)}${parts[1].slice(0, 1)}`.toUpperCase();
}

export function formatDate(value) {
  if (!value) return "";
  try {
    return new Intl.DateTimeFormat("en-PK", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
  } catch {
    return "";
  }
}

/** Soft avatar colours from the store theme, picked from the name so a person keeps the same colour. */
const AVATAR_TONES = [
  "bg-brand-soft text-brand",
  "bg-blush text-[#be185d]",
  "bg-mint text-[#047857]",
  "bg-sky text-[#0369a1]",
  "bg-[#fff4d6] text-[#b45309]",
];

export function avatarTone(name = "") {
  let sum = 0;
  for (const char of String(name)) sum += char.charCodeAt(0);
  return AVATAR_TONES[sum % AVATAR_TONES.length];
}
