"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  Ban,
  ChevronDown,
  LayoutTemplate,
  Image as ImageIcon,
  FolderTree,
  GalleryHorizontalEnd,
  LayoutDashboard,
  LogOut,
  Menu,
  Contact,
  MessageCircle,
  Package,
  ShoppingBag,
  ShoppingCart,
  Store,
  Truck,
  Users,
  X,
  Wallet,
  Radar,
  Gift,
  Calculator,
  Factory,
} from "@/components/icons";
import { adminFetch } from "@/lib/admin";
import { ADMIN_BADGES_REFRESH } from "@/lib/adminEvents";
import { cn } from "@/lib/cn";
import { KeyboardWatcher } from "@/components/layout/KeyboardWatcher";
import { AdminDialogs } from "@/components/admin/dialogs";
import { AdminBreadcrumbs } from "@/components/admin/AdminBreadcrumbs";
import { FINANCE_PATH, FINANCE_TABS, financeHref, financeTabFrom } from "@/components/admin/money/financeTabs";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/vendors", label: "Vendors", icon: Factory },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag, badgeKey: "newOrders" },
  { href: "/admin/postex", label: "PostEx", icon: Truck },
  { href: "/admin/money", label: "Finance", icon: Wallet },
  { href: "/admin/rewards", label: "Rewards", icon: Gift },
  { href: "/admin/pricing", label: "Pricing", icon: Calculator },
  { href: "/admin/visitors", label: "Visitors", icon: Radar },
  { href: "/admin/carts", label: "Carts", icon: ShoppingCart, badgeKey: "activeCarts" },
  { href: "/admin/support", label: "Support", icon: MessageCircle, badgeKey: "supportUnread" },
  { href: "/admin/contacts", label: "Contacts", icon: Contact },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/blocklist", label: "Blocklist", icon: Ban },
  { href: "/admin/shipping", label: "Shipping", icon: Truck },
  { href: "/admin/home-banners", label: "Home banners", icon: GalleryHorizontalEnd },
  { href: "/admin/banner", label: "Sale banner", icon: ImageIcon },
];

const byHref = Object.fromEntries(NAV.map((item) => [item.href, item]));

/**
 * The sidebar, grouped: related screens sit together under one dropdown.
 * Every screen in NAV appears exactly once. `quick` links open a screen already filtered.
 */
const SECTIONS = [
  { id: "home", items: ["/admin"] },
  {
    id: "orders",
    label: "Orders",
    icon: ShoppingBag,
    items: [{ href: "/admin/orders", label: "All orders" }, "/admin/postex", "/admin/carts"],
    quick: [
      { href: "/admin/orders?status=new", label: "New orders", badgeKey: "newOrders" },
      { href: "/admin/orders?range=today", label: "Today’s orders" },
      { href: "/admin/orders?advanceStatus=pending", label: "Advance pending" },
    ],
  },
  { id: "catalog", label: "Catalog", icon: Package, items: ["/admin/products", "/admin/categories", "/admin/vendors", "/admin/pricing"] },
  {
    id: "customers",
    label: "Customers",
    icon: Users,
    items: ["/admin/users", "/admin/visitors", "/admin/contacts", "/admin/rewards", "/admin/blocklist"],
  },
  {
    id: "money",
    label: "Finance",
    icon: Wallet,
    items: FINANCE_TABS.map((tab) => ({ href: financeHref(tab.id), label: tab.label, icon: tab.icon, tab: tab.id })),
  },
  { id: "support", items: ["/admin/support"] },
  { id: "store", label: "Storefront", icon: LayoutTemplate, items: ["/admin/home-banners", "/admin/banner", "/admin/shipping"] },
].map((section) => ({
  ...section,
  // Entries are hrefs from NAV, or objects that override a NAV entry (or stand alone, like Finance tabs).
  items: section.items.map((entry) => (typeof entry === "string" ? byHref[entry] : { ...byHref[entry.href], ...entry })),
}));

/** A quick link is on when the page matches and every filter in its link is in the address bar. */
function quickActive(link, pathname, searchParams) {
  const [path, query = ""] = link.href.split("?");
  if (pathname !== path) return false;
  const wanted = new URLSearchParams(query);
  return [...wanted.entries()].every(([key, value]) => searchParams?.get(key) === value);
}

function sectionActive(section, pathname, searchParams) {
  return section.items.some((item) => isActive(item, pathname, searchParams));
}

const OPEN_KEY = "mm-admin-nav-open";

function readOpenChoices() {
  try {
    return JSON.parse(window.localStorage.getItem(OPEN_KEY) || "{}") || {};
  } catch {
    return {};
  }
}

/** Desktop sidebar links. Groups open on their own when you are on one of their screens. */
function SidebarNav({ pathname, badges }) {
  const searchParams = useSearchParams();
  // Only what the admin chose by tapping a group; otherwise a group is open when it holds the current screen.
  const [choices, setChoices] = useState(readOpenChoices);

  function toggle(id, open) {
    setChoices((prev) => {
      const next = { ...prev, [id]: !open };
      try {
        window.localStorage.setItem(OPEN_KEY, JSON.stringify(next));
      } catch {
        /* storage is optional */
      }
      return next;
    });
  }

  const link = (active) =>
    cn(
      "flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium transition",
      active ? "bg-indigo-500 text-white shadow-sm" : "text-slate-300 hover:bg-white/10 hover:text-white"
    );

  return (
    <nav aria-label="Admin" className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto p-2 [&>*]:shrink-0">
      {SECTIONS.map((section) => {
        if (!section.label) {
          const item = section.items[0];
          const Icon = item.icon;
          const active = isActive(item, pathname);
          return (
            <Link key={section.id} href={item.href} aria-current={active ? "page" : undefined} className={cn(link(active), "h-10")}>
              <Icon size={16} aria-hidden="true" />
              <span className="flex-1">{item.label}</span>
              <NavBadge count={item.badgeKey ? badges[item.badgeKey] : 0} dark />
            </Link>
          );
        }

        const here = sectionActive(section, pathname, searchParams);
        const open = choices[section.id] ?? here;
        const GroupIcon = section.icon;
        const quickOn = (section.quick || []).find((q) => quickActive(q, pathname, searchParams));
        // Closed group still shows what is waiting inside it.
        const waiting = section.items.reduce((sum, item) => sum + (item.badgeKey ? badges[item.badgeKey] : 0), 0);
        const panelId = `nav-${section.id}`;
        return (
          <div key={section.id} className="mt-1 first:mt-0">
            <button
              type="button"
              onClick={() => toggle(section.id, open)}
              aria-expanded={open}
              aria-controls={panelId}
              className={cn(
                "flex h-10 w-full cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-semibold transition",
                here && !open ? "bg-white/10 text-white" : here ? "text-white" : "text-slate-300 hover:bg-white/10 hover:text-white"
              )}
            >
              <GroupIcon size={16} aria-hidden="true" className={here ? "text-indigo-300" : undefined} />
              <span className="flex-1 text-left">{section.label}</span>
              {!open ? <NavBadge count={waiting} dark /> : null}
              <ChevronDown size={15} aria-hidden="true" className={cn("shrink-0 text-slate-500 transition-transform", open && "rotate-180")} />
            </button>
            {open ? (
              <div id={panelId} className="ml-[1.15rem] mt-0.5 grid gap-0.5 border-l border-white/10 pl-2">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  // "All orders" is not lit while one of the order shortcuts below is.
                  const active = isActive(item, pathname, searchParams) && !(quickOn && item.href === quickOn.href.split("?")[0]);
                  return (
                    <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={link(active)}>
                      <Icon size={15} aria-hidden="true" />
                      <span className="flex-1 truncate">{item.label}</span>
                      <NavBadge count={item.badgeKey ? badges[item.badgeKey] : 0} dark />
                    </Link>
                  );
                })}
                {section.quick?.length ? (
                  <div className="mb-1 mt-1 grid gap-0.5 rounded-lg bg-white/[0.04] p-1">
                    <p className="px-2 pb-0.5 pt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Quick view</p>
                    {section.quick.map((q) => {
                      const on = quickOn === q;
                      return (
                        <Link
                          key={q.href}
                          href={q.href}
                          aria-current={on ? "page" : undefined}
                          className={cn(
                            "flex h-8 items-center gap-2 rounded-md px-2 text-[13px] transition",
                            on ? "bg-indigo-500/90 font-semibold text-white" : "text-slate-400 hover:bg-white/10 hover:text-white"
                          )}
                        >
                          <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", on ? "bg-white" : "bg-slate-500")} aria-hidden="true" />
                          <span className="flex-1 truncate">{q.label}</span>
                          <NavBadge count={q.badgeKey ? badges[q.badgeKey] : 0} dark />
                        </Link>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}

/** Phone tab bar: the four screens used most. Everything else is under "More". */
const TABS = [
  { href: "/admin", label: "Home" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/support", label: "Support" },
].map((tab) => ({ ...NAV.find((item) => item.href === tab.href), label: tab.label }));
const TAB_HREFS = new Set(TABS.map((item) => item.href));

/** Is this link the screen on show? Finance tabs also look at ?tab=. */
function isActive(item, pathname, searchParams) {
  if (item.tab) return pathname === FINANCE_PATH && financeTabFrom(searchParams) === item.tab;
  return item.exact ? pathname === item.href : pathname.startsWith(item.href);
}

const BADGE_POLL_MS = 8000;

function NavBadge({ count, dark }) {
  if (!count || count < 1) return null;
  const label = count > 99 ? "99+" : String(count);
  return (
    <span
      className={cn(
        "ml-auto inline-flex h-5 min-w-[1.35rem] items-center justify-center rounded-full px-1.5",
        "text-[11px] font-bold tabular-nums leading-none tracking-tight",
        "shadow-sm ring-2",
        dark
          ? "bg-gradient-to-b from-rose-400 to-rose-600 text-white ring-slate-950"
          : "bg-gradient-to-b from-rose-500 to-rose-700 text-white ring-white"
      )}
      aria-label={`${label} waiting`}
    >
      {label}
    </span>
  );
}

/** Small count pinned to the corner of a phone menu icon. */
function IconBadge({ count }) {
  if (!count || count < 1) return null;
  return (
    <span className="absolute -top-2 left-3.5 inline-flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold tabular-nums leading-none text-white ring-2 ring-white">
      {count > 99 ? "99+" : count}
    </span>
  );
}

/** Phone bottom bar, always within thumb reach. */
function MobileTabBar({ pathname, badges, menuOpen, onMenu }) {
  const moreActive = menuOpen || !TABS.some((item) => isActive(item, pathname));
  const moreCount = NAV.reduce(
    (sum, item) => sum + (item.badgeKey && !TAB_HREFS.has(item.href) ? badges[item.badgeKey] : 0),
    0
  );
  const tab = "flex min-w-0 flex-col items-center justify-center gap-1 text-[11px] font-semibold leading-none transition";

  return (
    <nav
      aria-label="Main"
      className="hide-on-keyboard fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="mx-auto grid h-[3.75rem] max-w-xl grid-cols-5">
        {TABS.map((item) => {
          const active = !menuOpen && isActive(item, pathname);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(tab, active ? "text-indigo-600" : "text-slate-500")}
            >
              <span className="relative">
                <Icon size={22} strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
                <IconBadge count={item.badgeKey ? badges[item.badgeKey] : 0} />
              </span>
              {item.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={onMenu}
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          className={cn(tab, moreActive ? "text-indigo-600" : "text-slate-500")}
        >
          <span className="relative">
            <Menu size={22} strokeWidth={moreActive ? 2.4 : 1.9} aria-hidden="true" />
            <IconBadge count={moreCount} />
          </span>
          More
        </button>
      </div>
    </nav>
  );
}

/** Phone menu groups: the sidebar sections, with Dashboard, Finance and Support together as "Main". */
const MOBILE_GROUPS = [
  { label: "Main", items: SECTIONS.filter((s) => !s.label).flatMap((s) => s.items) },
  ...SECTIONS.filter((s) => s.label).map((s) => ({
    label: s.label,
    quick: s.quick,
    // Phone tiles use the full screen name ("Orders", not "All orders"); Finance tiles keep their tab names.
    items: s.items.map((item) => ({ ...item, label: item.tab ? item.label : byHref[item.href]?.label || item.label })),
  })),
];

/** Phone menu: every screen as a big tile, plus store link and log out. */
function MobileMenu({ pathname, badges, account, onClose, onLogout }) {
  const searchParams = useSearchParams();
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    const previous = document.body.style.overflowY;
    document.body.style.overflowY = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflowY = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden">
      <button type="button" aria-label="Close menu" onClick={onClose} className="absolute inset-0 bg-slate-950/50" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Admin menu"
        className="relative max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-2xl bg-white px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 pl-1">
          <div className="min-w-0">
            <p className="text-base font-semibold leading-tight text-slate-900">All screens</p>
            <p className="truncate text-xs text-slate-500">{account}</p>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Close menu"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {MOBILE_GROUPS.map((group) => (
          <section key={group.label} className="mt-3">
            <h2 className="mb-1.5 pl-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{group.label}</h2>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {group.items.map((item) => {
                const active = isActive(item, pathname, searchParams);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-[4.75rem] min-w-0 flex-col items-center justify-center gap-2 rounded-xl px-1 text-center text-xs font-semibold leading-tight",
                      active ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-700"
                    )}
                  >
                    <span className="relative">
                      <Icon size={22} aria-hidden="true" />
                      <IconBadge count={item.badgeKey ? badges[item.badgeKey] : 0} />
                    </span>
                    {item.label}
                  </Link>
                );
              })}
            </div>
            {group.quick?.length ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {group.quick.map((q) => (
                  <Link
                    key={q.href}
                    href={q.href}
                    onClick={onClose}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-indigo-100 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700"
                  >
                    {q.label}
                    {q.badgeKey && badges[q.badgeKey] ? (
                      <span className="rounded-full bg-rose-600 px-1.5 text-[10px] font-bold text-white">{badges[q.badgeKey]}</span>
                    ) : null}
                  </Link>
                ))}
              </div>
            ) : null}
          </section>
        ))}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Link
            href="/"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700"
          >
            <Store size={18} aria-hidden="true" />
            View store
          </Link>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-rose-200 text-sm font-semibold text-rose-700"
          >
            <LogOut size={18} aria-hidden="true" />
            Log out
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const [badges, setBadges] = useState({ newOrders: 0, supportUnread: 0, activeCarts: 0 });

  useEffect(() => {
    let alive = true;
    adminFetch("/admin/me")
      .then((data) => {
        if (!alive) return;
        setAdmin(data.customer);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setLoading(false);
        router.replace("/admin/login");
      });
    return () => {
      alive = false;
    };
  }, [router]);

  useEffect(() => {
    if (!admin) return undefined;
    let alive = true;

    async function loadBadges() {
      if (document.visibilityState === "hidden") return;
      try {
        const data = await adminFetch(`/admin/badges?_=${Date.now()}`);
        if (!alive) return;
        setBadges({
          newOrders: Number(data.newOrders) || 0,
          supportUnread: Number(data.supportUnread) || 0,
          activeCarts: Number(data.activeCarts) || 0,
        });
      } catch {
        /* keep last known */
      }
    }

    loadBadges();
    const timer = window.setInterval(loadBadges, BADGE_POLL_MS);
    const onFocus = () => loadBadges();
    const onRefresh = () => loadBadges();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    window.addEventListener(ADMIN_BADGES_REFRESH, onRefresh);

    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
      window.removeEventListener(ADMIN_BADGES_REFRESH, onRefresh);
    };
  }, [admin, pathname]);

  async function logout() {
    await adminFetch("/auth/logout", { method: "POST" }).catch(() => null);
    router.replace("/admin/login");
  }

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center bg-slate-950 text-white">
        <p className="text-sm text-slate-300">Loading admin…</p>
      </div>
    );
  }

  if (!admin) return null;

  return (
    <div className="flex min-h-dvh bg-slate-100 text-slate-900">
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col bg-slate-950 text-white lg:flex">
        <div className="border-b border-white/10 px-4 py-4">
          <p className="text-base font-semibold tracking-tight">Masti Admin</p>
          <p className="mt-0.5 truncate text-xs text-slate-400">{admin.email || admin.name}</p>
        </div>
        <Suspense fallback={<div className="flex-1" />}>
          <SidebarNav pathname={pathname} badges={badges} />
        </Suspense>
        <div className="border-t border-white/10 p-2">
          <Link
            href="/"
            className="mb-1 inline-flex h-10 w-full items-center gap-2 rounded-lg px-3 text-sm text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <Store size={16} aria-hidden="true" />
            View store
          </Link>
          <button
            type="button"
            onClick={logout}
            className="inline-flex h-10 w-full items-center gap-2 rounded-lg px-3 text-sm text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <LogOut size={16} aria-hidden="true" />
            Log out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-3 py-1 backdrop-blur sm:px-4 lg:px-5 lg:py-3">
          <div className="flex min-h-11 items-center justify-between gap-3 lg:min-h-0">
            <p className="text-base font-semibold lg:hidden">Masti Admin</p>
            <Suspense fallback={<div className="hidden h-8 lg:block" />}>
              <AdminBreadcrumbs pathname={pathname} sections={SECTIONS} className="hidden min-w-0 flex-1 lg:flex" />
            </Suspense>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-1.5 px-1 text-sm font-semibold text-indigo-600 lg:hidden"
            >
              <Store size={16} aria-hidden="true" />
              View store
            </Link>
          </div>
          <Suspense fallback={null}>
            <AdminBreadcrumbs pathname={pathname} sections={SECTIONS} phone className="flex pb-1.5 lg:hidden" />
          </Suspense>
        </header>
        {/* Bottom padding on phones keeps the last card clear of the tab bar. */}
        <main className="min-w-0 flex-1 px-3 pb-28 pt-4 sm:px-4 lg:p-5">{children}</main>
      </div>

      <MobileTabBar pathname={pathname} badges={badges} menuOpen={menuOpen} onMenu={() => setMenuOpen((open) => !open)} />
      {menuOpen ? (
        <Suspense fallback={null}>
          <MobileMenu
            pathname={pathname}
            badges={badges}
            account={admin.email || admin.name}
            onClose={closeMenu}
            onLogout={logout}
          />
        </Suspense>
      ) : null}
      <KeyboardWatcher />
      <AdminDialogs />
    </div>
  );
}
