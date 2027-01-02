// Accounts: the same sign-in, profile, photo and order calls the website's account pages make.
import { useCallback } from "react";
import { Platform } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useFocusEffect } from "expo-router";
import { api, ApiError } from "./api";
import { useAuth } from "../store/auth";

/* ---------- Phone (same rules as frontend/src/lib/phone.js) ---------- */

export function normalizePhone(input) {
  let digits = String(input || "").replace(/[^\d]/g, "");
  if (digits.startsWith("92") && digits.length === 12) digits = `0${digits.slice(2)}`;
  if (digits.startsWith("3") && digits.length === 10) digits = `0${digits}`;
  return digits;
}

export function isPkMobile(value) {
  return /^03\d{9}$/.test(normalizePhone(value));
}

/** 03001234567 → 0300-1234567 for display. */
export function prettyPhone(value) {
  const phone = normalizePhone(value);
  return isPkMobile(phone) ? `${phone.slice(0, 4)}-${phone.slice(4)}` : String(value || "");
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Server error codes → the form field they belong under (same as the website). */
export const AUTH_ERROR_FIELDS = {
  EMAIL_TAKEN: "email",
  PHONE_TAKEN: "phone",
  ACCOUNT_NOT_FOUND: "identifier",
  NO_PASSWORD: "identifier",
  BAD_IDENTIFIER: "identifier",
  WRONG_PASSWORD: "password",
};

export function firstName(name) {
  const part = String(name || "").trim().split(/\s+/)[0];
  return part || "friend";
}

export function initials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function orderDate(value, month = "short") {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-PK", { day: "numeric", month, year: "numeric", timeZone: "Asia/Karachi" });
}

/* ---------- Order status (labels exactly like the website's menu history) ---------- */

const STATUS = {
  new: { label: "Placed", tone: "sky" },
  confirmed: { label: "Confirmed", tone: "brand" },
  packed: { label: "Packed", tone: "brand" },
  shipped: { label: "On the way", tone: "amber" },
  delivered: { label: "Delivered", tone: "green" },
  cancelled: { label: "Cancelled", tone: "rose" },
  returned: { label: "Returned", tone: "rose" },
};

export function statusOf(status) {
  return STATUS[status] || { label: String(status || "Placed"), tone: "muted" };
}

/** Badge colours for a status tone, tuned for light and dark mode. */
export function toneColors(tone, c) {
  const dark = c.scheme === "dark";
  switch (tone) {
    case "sky":
      return dark ? { bg: "rgba(56,189,248,0.16)", fg: "#7dd3fc" } : { bg: "#e0f2fe", fg: "#0369a1" };
    case "brand":
      return { bg: c.brandSoft, fg: c.brand };
    case "amber":
      return dark ? { bg: "rgba(251,191,36,0.16)", fg: "#fcd34d" } : { bg: "#fef3c7", fg: "#b45309" };
    case "green":
      return dark ? { bg: "rgba(74,222,128,0.14)", fg: "#4ade80" } : { bg: "#dcfce7", fg: "#15803d" };
    case "rose":
      return { bg: c.saleSoft, fg: c.sale };
    default:
      return { bg: c.sunken, fg: c.inkSoft };
  }
}

export const ORDER_STEPS = [
  { id: "new", label: "Placed", hint: "We got your order" },
  { id: "confirmed", label: "Confirmed", hint: "Team checked it" },
  { id: "packed", label: "Packed", hint: "Toys boxed carefully" },
  { id: "shipped", label: "Shipped", hint: "On the way" },
  { id: "delivered", label: "Delivered", hint: "Happy unboxing" },
];

export const ACTIVE_STATUSES = new Set(["new", "confirmed", "packed", "shipped"]);

export function paymentLabel(payment) {
  if (!payment?.method) return "";
  const method =
    payment.method === "jazzcash" ? "JazzCash" : payment.method === "easypaisa" ? "EasyPaisa" : payment.method === "cod" ? "Cash on delivery" : payment.method;
  const plan = payment.advancePlan && payment.advancePlan !== "none" ? `Advance ${payment.advancePlan}% · ` : "";
  return `${plan}${method}${payment.receipt?.url ? " · receipt" : ""}`;
}

/* ---------- Session ---------- */

/** Save what a sign-in call returned. Throws if the store server sent no app token. */
export function acceptSession(data) {
  if (!data?.token || !data?.customer) {
    throw new ApiError("Signing in from the app isn't available yet. Please try again in a little while.", 0, "NO_APP_TOKEN");
  }
  useAuth.getState().setSession(data.token, data.customer);
  return data.customer;
}

/** Sign-up and sign-in can answer with "we emailed a code" instead of a session: { verify }. */
function sessionOrCode(data) {
  if (data?.verify) return { verify: data.verify };
  acceptSession(data);
  return {};
}

/** Step 2 of sign-up: the 6 numbers from the email. */
export async function confirmEmailCode(ticket, code) {
  return acceptSession(await api("/auth/verify", { method: "POST", body: JSON.stringify({ ticket, code }) }));
}

export async function resendEmailCode(ticket, purpose) {
  return (await api("/auth/code/resend", { method: "POST", body: JSON.stringify({ ticket, purpose }) })).verify;
}

/** Forgot password: email a code, then send it back with the new password. */
export async function askPasswordCode(identifier) {
  const id = String(identifier || "").trim();
  const data = await api("/auth/forgot", {
    method: "POST",
    body: JSON.stringify({ identifier: id.includes("@") ? id.toLowerCase() : normalizePhone(id) }),
  });
  return data.verify;
}

export async function resetPassword(ticket, code, password) {
  return acceptSession(await api("/auth/reset", { method: "POST", body: JSON.stringify({ ticket, code, password }) }));
}

export async function signInWithPassword(identifier, password) {
  const id = String(identifier || "").trim();
  const data = await api("/auth/login", {
    method: "POST",
    body: JSON.stringify({ identifier: id.includes("@") ? id.toLowerCase() : normalizePhone(id), password, emailCode: true }),
  });
  return sessionOrCode(data);
}

export async function registerAccount({ name, email, phone, password }) {
  const data = await api("/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      phone: normalizePhone(phone),
      password,
      emailCode: true,
    }),
  });
  return sessionOrCode(data);
}

export async function signInWithGoogleToken(credential) {
  const data = await api("/auth/google", { method: "POST", body: JSON.stringify({ credential }) });
  return acceptSession(data);
}

/** Sign out here and on the server (clears any cookie the phone's network layer kept). */
export async function signOutEverywhere(queryClient) {
  try {
    await api("/auth/logout", { method: "POST", timeout: 6000 });
  } catch {
    // Signed out on this phone anyway.
  }
  useAuth.getState().signOut();
  queryClient?.removeQueries({ queryKey: ["account"] });
}

export async function deleteMyAccount(queryClient) {
  await api("/auth/me", { method: "DELETE" });
  useAuth.getState().signOut();
  queryClient?.removeQueries({ queryKey: ["account"] });
}

/** Go back to where the shopper was (or a safe app path from ?next=), after signing in. */
export function leaveSignIn(next) {
  const target = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "";
  if (target) router.replace(target);
  else if (router.canGoBack()) router.back();
  else router.replace("/(tabs)/account");
}

/* ---------- Data hooks (react-query; refreshed when the screen comes into focus) ---------- */

function useRefetchOnFocus(refetch, enabled) {
  useFocusEffect(
    useCallback(() => {
      if (enabled) refetch();
    }, [enabled, refetch])
  );
}

/** Fresh profile from the server; keeps the saved user in sync (admin edits, other devices). */
export function useMe() {
  const token = useAuth((state) => state.token);
  const result = useQuery({
    queryKey: ["account", "me", token],
    enabled: Boolean(token),
    queryFn: async () => {
      const data = await api("/auth/me");
      if (data?.customer) useAuth.getState().setUser(data.customer);
      return data;
    },
    staleTime: 30 * 1000,
  });
  useRefetchOnFocus(result.refetch, Boolean(token));
  return result;
}

export function useMyOrders() {
  const token = useAuth((state) => state.token);
  const result = useQuery({
    queryKey: ["account", "orders", token],
    enabled: Boolean(token),
    queryFn: async () => (await api("/account/orders")).orders || [],
    staleTime: 15 * 1000,
  });
  useRefetchOnFocus(result.refetch, Boolean(token));
  return result;
}

/** Play & Earn wallet; null when the shop has the games switched off. */
export function useCredits() {
  const token = useAuth((state) => state.token);
  return useQuery({
    queryKey: ["account", "credits", token],
    enabled: Boolean(token),
    queryFn: async () => {
      const data = await api("/rewards/me");
      return data?.settings?.enabled === false ? null : data;
    },
    staleTime: 30 * 1000,
  });
}

/**
 * The welcome-back reward (10% off the next order). The store hands it out per delivered order
 * and shows it on that order's page, so look at the latest delivered orders.
 */
export function useWelcomeReward(orders, phone) {
  const delivered = (orders || []).filter((order) => order.status === "delivered").slice(0, 2);
  const key = delivered.map((order) => order.orderNumber).join(",");
  return useQuery({
    queryKey: ["account", "reward", phone, key],
    enabled: Boolean(phone && key),
    queryFn: async () => {
      for (const order of delivered) {
        try {
          const data = await api(`/orders/${encodeURIComponent(order.orderNumber)}?phone=${encodeURIComponent(phone)}`);
          if (data?.reward && new Date(data.reward.expiresAt) > new Date()) return data.reward;
        } catch {
          // Try the next one.
        }
      }
      return null;
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useInvalidateAccount() {
  const queryClient = useQueryClient();
  return useCallback(() => queryClient.invalidateQueries({ queryKey: ["account"] }), [queryClient]);
}

/* ---------- Profile photo ---------- */

/**
 * Pick a photo, crop it square and shrink it to a 256 px JPEG (like the website), then save it.
 * Returns the updated customer, or null when the shopper cancelled.
 */
export async function pickAndSaveAvatar() {
  const ImagePicker = await import("expo-image-picker");
  const { manipulateAsync, SaveFormat } = await import("expo-image-manipulator");
  if (Platform.OS !== "web") {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted && permission.accessPrivileges !== "limited") {
      throw new ApiError("Allow photo access in Settings to choose a profile picture.", 0);
    }
  }
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  if (picked.canceled || !picked.assets?.[0]) return null;
  const asset = picked.assets[0];
  // Centre square crop (the editor is skipped on some phones and on web), then 256 × 256.
  const width = asset.width || 0;
  const height = asset.height || 0;
  const actions = [];
  if (width && height && width !== height) {
    const side = Math.min(width, height);
    actions.push({ crop: { originX: Math.floor((width - side) / 2), originY: Math.floor((height - side) / 2), width: side, height: side } });
  }
  actions.push({ resize: { width: 256, height: 256 } });
  const result = await manipulateAsync(asset.uri, actions, { compress: 0.85, format: SaveFormat.JPEG, base64: true });
  if (!result.base64) throw new ApiError("This photo could not be opened. Try another one.", 0);
  return saveAvatar(`data:image/jpeg;base64,${result.base64}`);
}

export async function saveAvatar(avatar) {
  const data = await api("/auth/me/avatar", { method: "PATCH", body: JSON.stringify({ avatar }) });
  if (data?.customer) useAuth.getState().setUser(data.customer);
  return data?.customer || null;
}
