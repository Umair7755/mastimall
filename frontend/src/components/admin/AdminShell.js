"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Ban,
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
} from "lucide-react";
import { adminFetch } from "@/lib/admin";
import { ADMIN_BADGES_REFRESH } from "@/lib/adminEvents";
import { cn } from "@/lib/cn";
import { KeyboardWatcher } from "@/components/layout/KeyboardWatcher";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/vendors", label: "Vendors", icon: Factory },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag, badgeKey: "newOrders" },
  { href: "/admin/money", label: "Money", icon: Wallet },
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

/** Phone tab bar: the four screens used most. Everything else is under "More". */
const TABS = [
  { href: "/admin", label: "Home" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/support", label: "Support" },
].map((tab) => ({ ...NAV.find((item) => item.href === tab.href), label: tab.label }));
const TAB_HREFS = new Set(TABS.map((item) => item.href));

function isActive(item, pathname) {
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

/** Phone menu: every screen as a big tile, plus store link and log out. */
function MobileMenu({ pathname, badges, account, onClose, onLogout }) {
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
        <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {NAV.map((item) => {
            const active = isActive(item, pathname);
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
        <nav className="flex flex-1 flex-col gap-0.5 p-2">
          {NAV.map((item) => {
            const active = isActive(item, pathname);
            const Icon = item.icon;
            const count = item.badgeKey ? badges[item.badgeKey] : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium transition",
                  active ? "bg-indigo-500 text-white" : "text-slate-300 hover:bg-white/10 hover:text-white"
                )}
              >
                <Icon size={16} aria-hidden="true" />
                <span className="flex-1">{item.label}</span>
                <NavBadge count={count} dark />
              </Link>
            );
          })}
        </nav>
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
            <p className="hidden text-xs text-slate-500 lg:block">Store control panel</p>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-1.5 px-1 text-sm font-semibold text-indigo-600 lg:hidden"
            >
              <Store size={16} aria-hidden="true" />
              View store
            </Link>
          </div>
        </header>
        {/* Bottom padding on phones keeps the last card clear of the tab bar. */}
        <main className="min-w-0 flex-1 px-3 pb-28 pt-4 sm:px-4 lg:p-5">{children}</main>
      </div>

      <MobileTabBar pathname={pathname} badges={badges} menuOpen={menuOpen} onMenu={() => setMenuOpen((open) => !open)} />
      {menuOpen ? (
        <MobileMenu
          pathname={pathname}
          badges={badges}
          account={admin.email || admin.name}
          onClose={closeMenu}
          onLogout={logout}
        />
      ) : null}
      <KeyboardWatcher />
    </div>
  );
}
