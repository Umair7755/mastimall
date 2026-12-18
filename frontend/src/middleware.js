import { NextResponse } from "next/server";

export function middleware(request) {
  const headers = new Headers(request.headers);
  headers.set("x-pathname", request.nextUrl.pathname);
  // Vercel knows the shopper's rough location; pass it on to the API (visitor tracking shows the city).
  for (const name of ["city", "country-region", "country"]) {
    const value = request.headers.get(`x-vercel-ip-${name}`);
    if (value) headers.set(`x-mm-${name}`, value);
    else headers.delete(`x-mm-${name}`);
  }
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots\\.txt|sitemap\\.xml|art/|brand/|posters/|trust/).*)",
  ],
};
