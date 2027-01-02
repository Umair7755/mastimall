import { NextResponse } from "next/server";

const VISITOR_COOKIE = "mall_vid";
const TRACKING_COOKIE_SECONDS = 400 * 24 * 60 * 60;

/*
 * Hidden admin. With ADMIN_GATE_KEY set, /admin and /api/admin answer "not found" to everyone, unless the
 * browser first opened the secret entrance /enter/<ADMIN_GATE_KEY>. That visit leaves a 30-day cookie which
 * holds a signature of the key (never the key itself). The admin password is still needed after that.
 */
const GATE_COOKIE = "mm_gate";
const GATE_SECONDS = 30 * 24 * 60 * 60;
const ENTER_PREFIX = "/enter/";

async function sign(key, text) {
  const data = new TextEncoder();
  const hmac = await crypto.subtle.importKey("raw", data.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", hmac, data.encode(text));
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

const gateSignature = (key) => sign(key, "mastimall-admin-gate-v1");

/**
 * Tell the API which shopper is calling, so its request limits count each person and not this whole server.
 * The host's edge sets cf-connecting-ip itself; a shopper cannot choose it. Anything they send as x-mm-shopper-* is dropped.
 */
async function passShopperAddress(request, headers) {
  headers.delete("x-mm-shopper-ip");
  headers.delete("x-mm-shopper-sig");
  const ip = request.headers.get("cf-connecting-ip") || "";
  const secret = process.env.REVALIDATE_SECRET || "";
  if (!ip || !secret) return;
  headers.set("x-mm-shopper-ip", ip);
  headers.set("x-mm-shopper-sig", await sign(secret, `mastimall-shopper-ip:${ip}`));
}

/** Same answer time whether the first or the last character differs. */
function sameText(a, b) {
  const left = String(a || "");
  const right = String(b || "");
  let diff = left.length ^ right.length;
  for (let i = 0; i < Math.max(left.length, right.length); i += 1) diff |= (left.charCodeAt(i) || 0) ^ (right.charCodeAt(i) || 0);
  return diff === 0;
}

/** What a stranger sees: the store's ordinary "page not found" (or a plain 404 for the API). */
function notFound(request, api) {
  if (api) return NextResponse.json({ error: "Not found" }, { status: 404, headers: { "cache-control": "no-store" } });
  return NextResponse.rewrite(new URL("/_not-found", request.url), { status: 404, headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } });
}

const isAdminPath = (pathname) => pathname === "/admin" || pathname.startsWith("/admin/") || pathname.startsWith("/api/admin/") || pathname === "/api/admin";

/** Returns a response when the admin gate has the last word, otherwise null. */
async function adminGate(request) {
  const key = process.env.ADMIN_GATE_KEY || "";
  const { pathname } = request.nextUrl;
  if (!key) return null; // gate not set up: admin works as before (password only)

  if (pathname.startsWith(ENTER_PREFIX)) {
    if (!sameText(decodeURIComponent(pathname.slice(ENTER_PREFIX.length)), key)) return notFound(request, false);
    const response = NextResponse.redirect(new URL("/admin/login", request.url));
    response.headers.set("cache-control", "no-store");
    response.headers.set("referrer-policy", "no-referrer");
    response.cookies.set(GATE_COOKIE, await gateSignature(key), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: GATE_SECONDS,
      path: "/",
    });
    return response;
  }

  if (!isAdminPath(pathname)) return null;
  const passed = sameText(request.cookies.get(GATE_COOKIE)?.value, await gateSignature(key));
  return passed ? null : notFound(request, pathname.startsWith("/api/"));
}

/** Same shape as the API's tracking ids (v_<time>_<random>). */
function newVisitorId() {
  const random = crypto.randomUUID().replace(/-/g, "").slice(0, 10);
  return `v_${Date.now().toString(36)}_${random}`;
}

export async function middleware(request) {
  const gated = await adminGate(request);
  if (gated) return gated;

  const { pathname } = request.nextUrl;
  const headers = new Headers(request.headers);
  headers.set("x-pathname", pathname);
  if (pathname.startsWith("/api/")) await passShopperAddress(request, headers);
  // Vercel knows the shopper's rough location; pass it on to the API (visitor tracking shows the city).
  for (const name of ["city", "country-region", "country"]) {
    const value = request.headers.get(`x-vercel-ip-${name}`);
    if (value) headers.set(`x-mm-${name}`, value);
    else headers.delete(`x-mm-${name}`);
  }

  // A brand-new visitor gets their id with the first page, before the page's own API calls run.
  // Otherwise those calls race, each makes its own id, and one person shows up as two visitors.
  const isPage = !pathname.startsWith("/api/") && !pathname.startsWith("/admin") && request.method === "GET";
  const newId = isPage && !request.cookies.get(VISITOR_COOKIE)?.value ? newVisitorId() : "";
  if (newId) {
    const cookieHeader = request.headers.get("cookie");
    headers.set("cookie", `${cookieHeader ? `${cookieHeader}; ` : ""}${VISITOR_COOKIE}=${newId}`);
  }

  const response = NextResponse.next({ request: { headers } });
  if (newId) {
    response.cookies.set(VISITOR_COOKIE, newId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: TRACKING_COOKIE_SECONDS,
      path: "/",
    });
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots\\.txt|sitemap\\.xml|art/|brand/|posters/|trust/).*)",
  ],
};
