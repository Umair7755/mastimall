"use client";

import { MastiLogo } from "@/components/brand/MastiLogo";
import { useHydrated } from "@/hooks/useStoreReady";

/**
 * The navbar logo, larger. It is added after hydration: the logo script fills every logo on the page
 * as soon as it loads, which would otherwise change this markup before React has taken it over.
 */
export function StoryLogo() {
  const ready = useHydrated();
  return (
    <div className="grid aspect-[760/292] w-[min(21rem,90%)] place-items-center">
      {ready ? <MastiLogo slogan="moods" orbit={false} tagline={false} className="!h-full !w-full" /> : null}
    </div>
  );
}
