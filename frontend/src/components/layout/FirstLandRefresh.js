"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { installBackGuard, isLandingPop, parentPath } from "@/lib/backGuard";

/**
 * Keeps the store fresh and Back inside it.
 * - Pages are sent with "no-store", so a first visit is always fresh and needs no reload.
 * - Only a page the browser froze and brought back (bfcache) is loaded again.
 * - Admin routes skipped
 */
export function FirstLandRefresh() {
  const pathname = usePathname();
  const router = useRouter();

  // Back pressed on the landing page: go up to the parent page instead of leaving the site.
  useEffect(() => {
    function onPopState(event) {
      if (!isLandingPop(event)) return;
      if (window.location.pathname.startsWith("/admin")) return;
      router.replace(parentPath(window.location.pathname));
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [router]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    if (pathname?.startsWith("/admin")) return undefined;

    function onPageShow(event) {
      // Safari/iOS often restores a frozen page — force a real reload.
      if (event.persisted) {
        window.location.reload();
      }
    }
    window.addEventListener("pageshow", onPageShow);

    // Keep Back inside the store for outside landings.
    installBackGuard(pathname);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [pathname]);

  return null;
}
