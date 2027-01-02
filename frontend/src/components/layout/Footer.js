"use client";

import Link from "next/link";
import { useId, useState } from "react";
import {
  Baby,
  ChevronDown,
  FileText,
  Gift,
  Globe,
  HeartHandshake,
  Info,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  PackageSearch,
  Phone,
  RefreshCcw,
  Search,
  ShieldCheck,
  Sofa,
  Gamepad2,
  Star,
  Store,
  Truck,
  UserRound,
  Wallet,
} from "@/components/icons";
import { AppComingSoon } from "@/components/brand/AppComingSoon";
import { MastiLogo } from "@/components/brand/MastiLogo";
import { SocialLinks } from "@/components/brand/SocialLinks";
import { OPEN_HELP_EVENT } from "@/components/support/HelpChat";
import { TrustBar } from "@/components/home/TrustBar";
import { useCheckoutSettings } from "@/hooks/useCheckoutSettings";
import { AGE_BANDS, AUDIENCES, BUDGETS } from "@/lib/constants";
import { STORE_ADDRESS, STORE_MAP_URL, SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_PHONE_DISPLAY } from "@/lib/contact";
import { cn } from "@/lib/cn";
import { formatPkr } from "@/lib/format";
import { CONTAINER } from "@/lib/layout";

const SITE_DOMAIN = "mastimall.pk";
const SITE_URL = "https://mastimall.pk";

/** Same icons as the header menu. */
const DEPARTMENT_ICONS = { toys: Gift, decor: Sofa };

const HELP_LINKS = [
  ["/track", PackageSearch, "Track an order"],
  ["/shipping", Truck, "Shipping & Delivery"],
  ["/returns", RefreshCcw, "Return & Refund"],
  ["/reviews", Star, "Customer reviews"],
  ["/play", Gamepad2, "Play & Earn games"],
  ["/about", Info, "About us"],
];

const LEGAL_LINKS = [
  ["/terms", "Terms"],
  ["/privacy", "Privacy"],
  ["/returns", "Returns"],
  ["/shipping", "Shipping"],
];

function FootLink({ href, icon: Icon, children }) {
  return (
    <Link href={href} prefetch={false} className="inline-flex min-h-10 items-center gap-2 text-white/85 transition hover:text-sun lg:min-h-9">
      <Icon aria-hidden="true" size={15} className="text-sun/90" />
      {children}
    </Link>
  );
}

/** A link group: tap to open on phones, always open from tablets up. */
function FootSection({ title, children }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="border-b border-white/10 sm:border-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={id}
        className="flex min-h-12 w-full items-center justify-between font-display text-base text-white sm:pointer-events-none sm:min-h-0 sm:text-lg"
      >
        {title}
        <ChevronDown
          aria-hidden="true"
          size={18}
          className={cn("text-white/60 transition-transform sm:hidden", open && "rotate-180")}
        />
      </button>
      <ul id={id} className={cn("grid gap-0.5 pb-3 sm:mt-3 sm:grid sm:pb-0", open ? "grid" : "hidden")}>
        {children}
      </ul>
    </div>
  );
}

export function Footer({ departments = [], whatsapp = "" }) {
  const delivery = useCheckoutSettings();
  const waDigits = String(whatsapp || SUPPORT_PHONE).replace(/[^\d]/g, "");
  const wa = waDigits.startsWith("92") ? waDigits : waDigits.replace(/^0/, "92");

  const promises = [
    { icon: ShieldCheck, title: "Checked prices", text: "Totals are verified on our server." },
    { icon: Truck, title: "Pakistan delivery", text: "Cash on delivery, all over Pakistan." },
    {
      icon: Package,
      title: `Free from ${formatPkr(delivery.freeShippingAt)}`,
      text: `Near cities ${formatPkr(delivery.nearFee)} · others ${formatPkr(delivery.farFee)}.`,
    },
    { icon: HeartHandshake, title: "Guest checkout", text: "Name, phone, city, address. Done." },
  ];

  return (
    <div className="mt-6">
      <TrustBar />

      <footer className="relative overflow-hidden bg-brand-dark text-white">
        <div className="pointer-events-none absolute -left-20 top-0 h-56 w-56 rounded-full bg-coral/20 blur-3xl" />
        <div className="pointer-events-none absolute -right-16 bottom-0 h-64 w-64 rounded-full bg-sun/20 blur-3xl" />

        <div className={`${CONTAINER} relative grid grid-cols-2 gap-2.5 py-6 sm:gap-3 sm:py-7 lg:grid-cols-4`}>
          {promises.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="rounded-2xl bg-white/8 p-3 backdrop-blur sm:p-4">
                <Icon aria-hidden="true" size={20} className="text-sun" />
                <p className="mt-1.5 font-display text-[15px] leading-tight sm:mt-2 sm:text-lg">{item.title}</p>
                <p className="mt-1 text-xs leading-snug text-white/75 sm:text-sm">{item.text}</p>
              </div>
            );
          })}
        </div>

        <div className={`${CONTAINER} relative grid gap-x-8 gap-y-2 pb-6 pt-1 sm:grid-cols-2 sm:gap-y-8 sm:pb-8 lg:grid-cols-[1.3fr_1fr_1fr_1fr]`}>
          <div className="pb-4 sm:pb-0 lg:row-span-2">
            <MastiLogo height={88} theme="dark" slogan="moods" orbit tagline={false} className="max-w-[14rem] sm:max-w-[16rem]" />
            <p className="mt-2 text-sm font-medium text-sun/90">Easy for kids. Fast for parents.</p>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-white/80">
              Toys and décor for Pakistani homes. Browse by age, type or budget, then order in under a minute.
            </p>

            <div className="mt-4 grid max-w-sm grid-cols-2 gap-2">
              {wa ? (
                <a
                  href={`https://wa.me/${wa}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-sun px-4 font-display text-sm text-ink transition hover:brightness-105"
                >
                  <MessageCircle aria-hidden="true" size={17} />
                  WhatsApp
                </a>
              ) : null}
              <a
                href={`tel:${SUPPORT_PHONE}`}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/25 px-4 font-display text-sm text-white transition hover:border-sun hover:text-sun"
              >
                <Phone aria-hidden="true" size={16} />
                {SUPPORT_PHONE_DISPLAY}
              </a>
            </div>
            <ul className="mt-3 grid gap-0.5 text-sm text-white/80">
              <li>
                <a href={`mailto:${SUPPORT_EMAIL}`} className="inline-flex min-h-9 items-center gap-2 transition hover:text-sun">
                  <Mail aria-hidden="true" size={15} className="text-sun/90" />
                  {SUPPORT_EMAIL}
                </a>
              </li>
              <li>
                <a href={SITE_URL} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-2 transition hover:text-sun">
                  <Globe aria-hidden="true" size={15} className="text-sun/90" />
                  {SITE_DOMAIN}
                </a>
              </li>
              <li>
                <a
                  href={STORE_MAP_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-9 items-start gap-2 py-1.5 transition hover:text-sun"
                >
                  <MapPin aria-hidden="true" size={15} className="mt-0.5 shrink-0 text-sun/90" />
                  <span>{STORE_ADDRESS}</span>
                </a>
              </li>
            </ul>
            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-white/60">Follow us</p>
            <SocialLinks className="mt-2" />
          </div>

          <div className="border-t border-white/10 sm:contents sm:border-0">
            <FootSection title="Shop">
              {departments.map((department) => (
                <li key={department.id}>
                  <FootLink href={`/${department.slug}`} icon={DEPARTMENT_ICONS[department.slug] || Store}>
                    {department.name}
                  </FootLink>
                </li>
              ))}
              {AUDIENCES.map((item) => (
                <li key={item.slug}>
                  <FootLink href={`/for/${item.slug}`} icon={item.slug === "baby" ? Baby : UserRound}>
                    {item.label}
                  </FootLink>
                </li>
              ))}
            </FootSection>

            <FootSection title="Find faster">
              {AGE_BANDS.slice(0, 4).map((item) => (
                <li key={item.slug}>
                  <FootLink href={`/age/${item.slug}`} icon={Search}>
                    Ages {item.label}
                  </FootLink>
                </li>
              ))}
              {BUDGETS.slice(0, 3).map((item) => (
                <li key={item.slug}>
                  <FootLink href={`/budget/${item.slug}`} icon={Wallet}>
                    {item.label}
                  </FootLink>
                </li>
              ))}
            </FootSection>

            <FootSection title="Help & info">
              {HELP_LINKS.map(([href, icon, label]) => (
                <li key={href}>
                  <FootLink href={href} icon={icon}>
                    {label}
                  </FootLink>
                </li>
              ))}
              <li>
                <FootLink href="/terms" icon={FileText}>
                  Terms & Privacy
                </FootLink>
              </li>
            </FootSection>
          </div>

          {/* Desktop: under the link columns, its bottom lined up with the social icons on the left. */}
          <AppComingSoon className="mt-4 sm:col-span-2 sm:mt-0 lg:col-span-3 lg:col-start-2 lg:w-full lg:max-w-md lg:self-end lg:justify-self-end" />
        </div>

        <div className="relative border-t border-white/10 bg-[#1e1b4b]">
          {/* Phones: centered, and the floating "Need help" button steps aside while this row shows (it has its
              own "Need help?" link). The phone's safe area is filled with this same colour. */}
          <div
            id="footer-end"
            className={`${CONTAINER} flex flex-col items-center gap-1.5 pb-[calc(1.1rem+env(safe-area-inset-bottom,0px))] pt-4 text-center text-xs text-white/70 sm:flex-row sm:justify-between sm:pb-4 sm:text-left sm:text-sm lg:pb-3.5`}
          >
            <p>
              © 2026 <span className="font-semibold text-white">Masti Mall</span>. All rights reserved.
            </p>
            <nav aria-label="Policies" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 sm:mr-40">
              {LEGAL_LINKS.map(([href, label]) => (
                <Link key={href} href={href} prefetch={false} className="underline-offset-2 transition hover:text-sun hover:underline">
                  {label}
                </Link>
              ))}
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event(OPEN_HELP_EVENT))}
                className="font-semibold text-sun underline-offset-2 hover:underline sm:hidden"
              >
                Need help?
              </button>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
