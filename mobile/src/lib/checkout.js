// Checkout helpers: the same rules as the website (frontend/src/components/checkout/CheckoutForm.js).
// Money is always priced by the server (/quote and /orders); nothing here decides a total.
import { Platform } from "react-native";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { api } from "./api";
import { useAuth } from "../store/auth";

export const SUPPORT_WHATSAPP_URL = "https://wa.me/923234008282";
export const SUPPORT_PHONE_DISPLAY = "0323-4008282";

export const WALLET_METHODS = new Set(["jazzcash", "easypaisa"]);
export const ALLOWED_PAYMENTS = new Set(["cod", "jazzcash", "easypaisa"]);
export const ALLOWED_ADVANCE = new Set(["none", "25", "50", "100"]);
const MAX_RECEIPT_BYTES = 2.5 * 1024 * 1024;

/** Mirror of the backend advance tiers, for labels before the first quote arrives. */
export const ADVANCE_PLANS = [
  { id: "none", label: "Pay on delivery", short: "COD", discountPercent: 0, advancePercent: 0, blurb: "Pay the rider. No advance, no extra discount." },
  { id: "25", label: "Pay 25% now", short: "25%", discountPercent: 5, advancePercent: 25, blurb: "Small advance helps cover delivery — you save 5%." },
  { id: "50", label: "Pay half now", short: "50%", discountPercent: 10, advancePercent: 50, blurb: "Split the bill — save 10% on toys & décor." },
  { id: "100", label: "Pay full now", short: "100%", discountPercent: 15, advancePercent: 100, blurb: "Best saving — 15% off products." },
];

export function advancePlanMeta(id) {
  return ADVANCE_PLANS.find((plan) => plan.id === id) || ADVANCE_PLANS[0];
}

/** Payment methods without account numbers: shown only if the settings call fails. */
export const FALLBACK_METHODS = [
  { id: "cod", label: "Cash on delivery", hint: "Pay the rider when your parcel arrives.", accent: "#0F766E" },
  { id: "jazzcash", label: "JazzCash", hint: "Send payment, then attach your receipt screenshot.", accent: "#E31C79" },
  { id: "easypaisa", label: "EasyPaisa", hint: "Send payment, then attach your receipt screenshot.", accent: "#00A838" },
];

export const FALLBACK_CITIES = [
  "Karachi", "Lahore", "Islamabad", "Rawalpindi", "Faisalabad", "Multan",
  "Peshawar", "Quetta", "Hyderabad", "Sialkot", "Gujranwala",
];

/* ---------- Phone (Pakistan mobile, same as frontend/src/lib/phone.js) ---------- */

export function normalizePhone(input) {
  let digits = String(input || "").replace(/[^\d]/g, "");
  if (digits.startsWith("92") && digits.length === 12) digits = `0${digits.slice(2)}`;
  if (digits.startsWith("3") && digits.length === 10) digits = `0${digits}`;
  return digits;
}

export function isPkMobile(value) {
  return /^03\d{9}$/.test(normalizePhone(value));
}

/** As the customer types: 03001234567 → 0300-1234567. */
export function formatPhoneInput(value) {
  const raw = String(value || "");
  if (/^\s*\+/.test(raw) || raw.replace(/\D/g, "").startsWith("92")) return raw.slice(0, 16);
  const digits = raw.replace(/\D/g, "").slice(0, 11);
  return digits.length > 4 ? `${digits.slice(0, 4)}-${digits.slice(4)}` : digits;
}

export function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

/* ---------- Validation (same messages as the website's schema) ---------- */

export function validateDelivery(values) {
  const errors = {};
  if (String(values.name || "").trim().length < 2) errors.name = "Please enter the name for the parcel.";
  if (!isPkMobile(values.phone)) errors.phone = "Phone number should look like 03XX-XXXXXXX.";
  if (String(values.city || "").trim().length < 2) errors.city = "Enter your city.";
  if (String(values.address || "").trim().length < 6) errors.address = "Add the house number, street and area.";
  if (values.email && !isEmail(values.email)) errors.email = "Enter a valid email.";
  if (values.whatsapp && !isPkMobile(values.whatsapp)) errors.whatsapp = "WhatsApp should look like 03XX-XXXXXXX.";
  if (String(values.notes || "").length > 300) errors.notes = "Keep notes under 300 letters.";
  return errors;
}

/* ---------- Saved checkout details on this phone (like the website's draft) ---------- */

const EMPTY_DRAFT = { name: "", phone: "", email: "", whatsapp: "", city: "", address: "", notes: "", paymentMethod: "cod", advancePlan: "none" };

export const useCheckoutDraft = create(
  persist(
    (set) => ({
      draft: EMPTY_DRAFT,
      saveDraft: (patch) => set((state) => ({ draft: { ...state.draft, ...patch } })),
    }),
    { name: "mastimall-checkout", storage: createJSONStorage(() => AsyncStorage) }
  )
);

/** The order just placed, for the "Order placed" screen and tracking (kept on this phone). */
export const useLastOrder = create(
  persist(
    (set) => ({
      last: null,
      setLast: (last) => set({ last }),
    }),
    { name: "mastimall-last-order", storage: createJSONStorage(() => AsyncStorage) }
  )
);

/* ---------- Server data ---------- */

/** Cities, delivery fees and the store's JazzCash / EasyPaisa accounts (Admin → Settings). */
export function useCheckoutSettings() {
  return useQuery({
    queryKey: ["checkout-settings"],
    queryFn: () => api("/settings/checkout"),
    staleTime: 5 * 60 * 1000,
    select: (data) => {
      const methods = (Array.isArray(data?.paymentMethods) && data.paymentMethods.length ? data.paymentMethods : FALLBACK_METHODS)
        .filter((method) => method?.id && ALLOWED_PAYMENTS.has(method.id));
      const cities = (Array.isArray(data?.cities) && data.cities.length ? data.cities : FALLBACK_CITIES).filter(
        (city) => city && city !== "Other"
      );
      return {
        paymentMethods: methods,
        cities,
        freeShippingAt: data?.freeShippingAt ?? null,
        nearFee: data?.nearFee ?? null,
        farFee: data?.farFee ?? null,
        nearCities: Array.isArray(data?.nearCities) ? data.nearCities : [],
      };
    },
  });
}

/**
 * Live prices from the server: lines, stock problems, delivery fee, advance plans,
 * welcome-back reward (by phone) and game credits (signed in).
 */
export function useQuote({ items, city, advancePlan = "none", useCredits = false, phone = "", token = null }) {
  const lines = items.map((item) => ({ productId: item.productId, qty: item.qty }));
  return useQuery({
    queryKey: ["quote", lines, city || "Other", advancePlan, Boolean(useCredits), phone || "", token ? "signed-in" : "guest"],
    queryFn: () =>
      api("/quote", {
        method: "POST",
        body: JSON.stringify({ city: city || "Other", advancePlan, useCredits: Boolean(useCredits), phone: phone || "", items: lines }),
      }),
    enabled: lines.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 15 * 1000,
    retry: 1,
  });
}

/** Plans in the order they are shown: pay on delivery first, then the bigger savings. */
export function orderedPlans(quote) {
  const fromServer = Array.isArray(quote?.plans) ? quote.plans : [];
  return ADVANCE_PLANS.map((meta) => {
    const server = fromServer.find((plan) => (plan.planId || plan.id) === meta.id);
    return {
      ...meta,
      discountAmount: server?.discountAmount ?? 0,
      total: server?.total ?? quote?.total ?? 0,
      advanceAmount: server?.advanceAmount ?? 0,
      balanceAmount: server?.balanceAmount ?? quote?.total ?? 0,
      known: Boolean(server),
    };
  });
}

// lib/api.js sends the signed-in customer's Bearer token by itself; `token` here only keys the cache.
/** Place the order (marked source "app" so the admin can tell app orders apart). */
export async function placeOrder(body) {
  const send = (source) => api("/orders", { method: "POST", body: JSON.stringify({ ...body, source }), timeout: 60000 });
  try {
    return await send("app");
  } catch (err) {
    // A server not yet updated for app orders rejects the "app" mark while validating (before any order
    // is made), so it is safe to send the same order once more as a regular store order.
    if (err?.status === 400 && /source: Invalid enum/i.test(err.message || "")) return send("web");
    throw err;
  }
}

/** Signed-in customer's saved details and last delivery address (website: GET /auth/me). */
export function useAccountPrefill(token) {
  return useQuery({
    queryKey: ["checkout-me", token ? "signed-in" : "guest"],
    queryFn: () => api("/auth/me"),
    enabled: Boolean(token),
    staleTime: 60 * 1000,
    retry: false,
  });
}

/** A guest order with a new phone makes an account (as on the website); sign this phone in to it. */
export function adoptSession(token, customer) {
  if (!token || useAuth.getState().token) return;
  useAuth.getState().setSession(token, customer || null);
}

/* ---------- Receipt photo ---------- */

function base64Bytes(base64) {
  const clean = String(base64 || "").replace(/=+$/, "");
  return Math.floor((clean.length * 3) / 4);
}

/**
 * Pick a receipt screenshot, shrink it to a sharp JPEG under 2.5 MB (the server limit),
 * and return { uri, dataUrl, name }. Returns null when the customer cancels.
 */
export async function pickReceipt() {
  if (Platform.OS !== "web") {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted && permission.accessPrivileges !== "limited") {
      throw new Error("Allow photo access in Settings to attach your payment receipt.");
    }
  }
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1, allowsEditing: false });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  const width = Number(asset.width) || 0;
  const name = asset.fileName || "receipt.jpg";

  for (const [maxWidth, compress] of [[1600, 0.75], [1200, 0.6], [900, 0.5]]) {
    const context = ImageManipulator.manipulate(asset.uri);
    if (width > maxWidth) context.resize({ width: maxWidth });
    const image = await context.renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
    if (saved.base64 && base64Bytes(saved.base64) <= MAX_RECEIPT_BYTES) {
      return { uri: saved.uri, dataUrl: `data:image/jpeg;base64,${saved.base64}`, name };
    }
  }
  throw new Error("Receipt is too large. Try a screenshot instead of a photo.");
}
