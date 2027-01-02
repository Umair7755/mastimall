import { Suspense } from "react";
import { headers } from "next/headers";
import { Fredoka, Nunito_Sans } from "next/font/google";
import { BannerSkeleton } from "@/components/layout/BannerSkeleton";
import { StoreBanner } from "@/components/layout/StoreBanner";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { ShopSheet } from "@/components/layout/ShopSheet";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { FirstLandRefresh } from "@/components/layout/FirstLandRefresh";
import { SlimChrome } from "@/components/layout/SlimChrome";
import { KeyboardWatcher } from "@/components/layout/KeyboardWatcher";
import { LiveStoreRefresh } from "@/components/layout/LiveStoreRefresh";
import { StoreAnalytics } from "@/components/analytics/StoreAnalytics";
import { MetaPixel } from "@/components/analytics/MetaPixel";
import { GoogleOneTap } from "@/components/auth/GoogleOneTap";
import { AccessGate } from "@/components/access/AccessGate";
import { HelpChat } from "@/components/support/HelpChat";
import { Providers } from "@/components/providers/Providers";
import { JsonLd } from "@/components/seo/JsonLd";
import { loadShell } from "@/lib/data";
import { siteUrl } from "@/lib/seo";
import { STORE_ADDRESS_PARTS } from "@/lib/contact";
import "./globals.css";

const fredoka = Fredoka({ subsets: ["latin"], variable: "--font-fredoka", display: "swap" });
const nunito = Nunito_Sans({ subsets: ["latin"], variable: "--font-nunito-sans", display: "swap" });

export const metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Masti Mall", template: "%s · Masti Mall" },
  description: "Toys + décor. Full masti. Bacchon ke toys aur ghar ka décor — cash on delivery across Pakistan.",
  robots: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  openGraph: {
    type: "website",
    siteName: "Masti Mall",
    locale: "en_PK",
    images: [{ url: "/brand/masti-mall-share.png", width: 1200, height: 630, alt: "Masti Mall: Many Moods, One Mall" }],
  },
  // No site-wide canonical: each page names its own (a shared "/" told Google every page was the homepage).
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/brand/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/favicon.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/brand/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

/** Keep the page usable when the mobile keyboard opens (chat / search). */
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

async function StorefrontChrome({ children }) {
  const requestHeaders = await headers();
  const pathname = requestHeaders.get("x-pathname") || "";
  if (pathname.startsWith("/admin")) {
    return children;
  }
  // Before launch: no menus, cart or search around the few open pages (set in middleware.js).
  if (requestHeaders.get("x-prelaunch")) return <SlimChrome>{children}</SlimChrome>;

  const { home, departments } = await loadShell();
  const shopHref = departments[0] ? `/${departments[0].slug}` : "/";
  const site = siteUrl();

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              name: "Masti Mall",
              url: site,
              logo: `${site}/brand/favicon.png`,
              slogan: "Toys + décor. Full masti.",
              address: { "@type": "PostalAddress", ...STORE_ADDRESS_PARTS },
            },
            {
              "@type": "WebSite",
              name: "Masti Mall",
              url: site,
              potentialAction: {
                "@type": "SearchAction",
                target: `${site}/search?q={search_term_string}`,
                "query-input": "required name=search_term_string",
              },
            },
          ],
        }}
      />
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-sun focus:px-4 focus:py-2"
      >
        Skip to toys
      </a>
      <Suspense fallback={<BannerSkeleton />}>
        <StoreBanner message={home.announcement} />
      </Suspense>
      <Header nav={home.nav} departments={departments} />
      <main id="content" className="mobile-chrome-pad flex-1">
        {children}
      </main>
      <Footer departments={departments} whatsapp={home.whatsapp} />
      <CartDrawer shopHref={shopHref} />
      <Suspense fallback={null}>
        <ShopSheet departments={departments} />
      </Suspense>
      <HelpChat />
      <FirstLandRefresh />
      <KeyboardWatcher />
      <LiveStoreRefresh />
      <StoreAnalytics />
      <MetaPixel />
      <GoogleOneTap />
      <AccessGate />
    </>
  );
}

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${fredoka.variable} ${nunito.variable} h-full`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col overflow-x-hidden" suppressHydrationWarning>
        <Providers>
          {/* A plain placeholder, not {children}: using the page as the fallback put every page in the HTML twice
              (two H1s, two Product schemas), which search engines read as duplicate content. */}
          <Suspense fallback={<div className="min-h-dvh flex-1" aria-busy="true" />}>
            <StorefrontChrome>{children}</StorefrontChrome>
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}
