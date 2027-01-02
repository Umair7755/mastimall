import Constants from "expo-constants";
import { getAuthToken, useAuth } from "../store/auth";

const extra = Constants.expoConfig?.extra || {};
export const API_URL = process.env.EXPO_PUBLIC_API_URL || extra.apiUrl || "https://www.mastimall.pk/api";
export const SITE_URL = process.env.EXPO_PUBLIC_SITE_URL || extra.siteUrl || "https://www.mastimall.pk";

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Sign-in calls answer 401 for a wrong password; that must not end an existing session.
const SIGN_IN_PATHS = /^\/auth\/(login|register|verify|reset|google)\b/;

/** mall_token from a Set-Cookie header (native fetch exposes it; older servers send no token in the body). */
function tokenFromCookie(res) {
  const header = res.headers?.get?.("set-cookie") || "";
  const match = /(?:^|[\s,;])mall_token=([^;,\s]+)/.exec(header);
  return match ? decodeURIComponent(match[1]) : null;
}

export async function api(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeout ?? 20000);
  const token = getAuthToken();
  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...options,
      signal: options.signal || controller.signal,
      // Only send a JSON content type with a body, so simple reads stay simple requests.
      headers: {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        // Signed in: the same token the website keeps in its cookie. The app header asks sign-in
        // calls to return the token in the body (the app keeps no cookies).
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(token || SIGN_IN_PATHS.test(path) ? { "X-Mall-Client": "app" } : {}),
        ...(options.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      // The session ended (expired, or the account was deleted): sign out quietly.
      if (res.status === 401 && token && !SIGN_IN_PATHS.test(path) && getAuthToken() === token) useAuth.getState().signOut();
      throw new ApiError(data?.message || data?.error || "Something went wrong. Please try again.", res.status, data?.code);
    }
    if (SIGN_IN_PATHS.test(path) && data && typeof data === "object" && !data.token) {
      const fromCookie = tokenFromCookie(res);
      if (fromCookie) data.token = fromCookie;
    }
    return data;
  } catch (err) {
    if (err?.name === "AbortError") throw new ApiError("The store is taking too long. Check your internet and try again.", 0);
    if (err instanceof ApiError) throw err;
    throw new ApiError("No internet connection. Please try again.", 0);
  } finally {
    clearTimeout(timer);
  }
}

/** Website pictures may be site paths (/art/x.svg); make them full links for the app. */
export function assetUrl(value) {
  // Images come as a plain path or as an object such as { url }.
  const url = typeof value === "string" ? value : value?.url || value?.src || "";
  if (!url) return null;
  if (/^https?:\/\//i.test(url) || url.startsWith("data:")) return url;
  return `${SITE_URL}${url.startsWith("/") ? "" : "/"}${url}`;
}

export function productImage(product) {
  return assetUrl(product?.images?.[0]?.url);
}

export function query(params) {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  });
  return search.toString();
}
