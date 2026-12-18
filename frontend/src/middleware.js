import { NextResponse } from "next/server";

const VISITOR_COOKIE = "mall_vid";
const TRACKING_COOKIE_SECONDS = 400 * 24 * 60 * 60;

/** Same shape as the API's tracking ids (v_<time>_<random>). */
function newVisitorId() {
  const random = crypto.randomUUID().replace(/-/g, "").slice(0, 10);
  return `v_${Date.now().toString(36)}_${random}`;
}

export function middleware(request) {
  const { pathname } = request.nextUrl;
  const headers = new Headers(request.headers);
  headers.set("x-pathname", pathname);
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
