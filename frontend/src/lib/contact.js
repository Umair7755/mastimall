/** Official public contact details — use everywhere in the storefront. */
export const SUPPORT_EMAIL = "contact@mastimall.pk";
export const SUPPORT_PHONE = "03234008282";
export const SUPPORT_PHONE_DISPLAY = "0323-4008282";
export const SUPPORT_WHATSAPP_INTL = "923234008282";
export const SUPPORT_WHATSAPP_URL = `https://wa.me/${SUPPORT_WHATSAPP_INTL}`;
export const SUPPORT_MAILTO = `mailto:${SUPPORT_EMAIL}`;
export const SUPPORT_TEL = `tel:${SUPPORT_PHONE}`;

/** Business address, shown in the footer and on the policy pages. */
export const STORE_ADDRESS = "H587A, Alghani Garden Phase 2, Lahore, Pakistan";
export const STORE_ADDRESS_PARTS = {
  streetAddress: "H587A, Alghani Garden Phase 2",
  addressLocality: "Lahore",
  addressRegion: "Punjab",
  addressCountry: "PK",
};
export const STORE_MAP_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(STORE_ADDRESS)}`;

export const SOCIAL_LINKS = [
  { id: "instagram", label: "Instagram", href: "https://www.instagram.com/mastimall.pk/" },
  { id: "facebook", label: "Facebook", href: "https://web.facebook.com/mastimall.pk" },
  { id: "threads", label: "Threads", href: "https://www.threads.com/@mastimall.pk" },
  { id: "tiktok", label: "TikTok", href: "https://www.tiktok.com/@mastimall.pk" },
  { id: "youtube", label: "YouTube", href: "https://www.youtube.com/@mastimall.pk30" },
  { id: "whatsapp", label: "WhatsApp Channel", href: "https://whatsapp.com/channel/0029VbE1Z6KBVJl5WJYU8b1F" },
];
