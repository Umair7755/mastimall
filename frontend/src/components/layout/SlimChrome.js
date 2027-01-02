import Link from "next/link";
import { MastiLogo } from "@/components/brand/MastiLogo";
import { StoreAnalytics } from "@/components/analytics/StoreAnalytics";
import { MetaPixel } from "@/components/analytics/MetaPixel";
import { KeyboardWatcher } from "@/components/layout/KeyboardWatcher";
import { SUPPORT_PHONE_DISPLAY, SUPPORT_WHATSAPP_URL } from "@/lib/contact";

/** Around the pages that stay open before launch. Plain links: the launch page is not part of the store app. */
export function SlimChrome({ children }) {
  return (
    <>
      <header className="flex justify-center border-b border-line/70 bg-white px-4 py-2">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" aria-label="Back to the Masti Mall launch page">
          <MastiLogo height={72} />
        </a>
      </header>
      <main id="content" className="flex-1">
        {children}
      </main>
      <footer className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 border-t border-line/70 px-4 py-4 text-sm text-ink-muted">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="inline-flex min-h-11 items-center font-semibold text-brand">
          ← Launch page
        </a>
        <Link href="/track" prefetch={false} className="inline-flex min-h-11 items-center">
          Track an order
        </Link>
        <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center">
          WhatsApp {SUPPORT_PHONE_DISPLAY}
        </a>
      </footer>
      <KeyboardWatcher />
      <StoreAnalytics />
      <MetaPixel />
    </>
  );
}
