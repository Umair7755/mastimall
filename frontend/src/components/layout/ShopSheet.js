"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Armchair,
  Baby,
  Bike,
  Blocks,
  BookOpen,
  Car,
  ChevronDown,
  ChevronRight,
  Flower2,
  Frame,
  Gamepad2,
  Gift,
  Heart,
  Home,
  Image as ImageIcon,
  Lamp,
  PackageSearch,
  Percent,
  Puzzle,
  ShoppingBag,
  Sofa,
  Sparkles,
  Trees,
  UserRound,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { useCartReady } from "@/hooks/useStoreReady";
import { useCart } from "@/store/cart";
import { useUi } from "@/store/ui";
import { cn } from "@/lib/cn";

/** Lucide icons by category slug — works for toys + décor without static SVGs. */
const CATEGORY_ICONS = {
  "remote-control": Car,
  "vehicles-and-ride-ons": Bike,
  "baby-toys": Baby,
  "dolls-and-pretend-play": Users,
  "building-and-puzzles": Blocks,
  "learning-and-creative": BookOpen,
  "outdoor-and-water-play": Trees,
  "games-and-fun": Gamepad2,
  "soft-toys": Heart,
  "gift-ideas": Gift,
  "wall-art": ImageIcon,
  "cushions-throws": Armchair,
  "lamps-lighting": Lamp,
  "vases-planters": Flower2,
  "frames-mirrors": Frame,
  "table-decor": UtensilsCrossed,
};

function categoryIcon(slug, departmentSlug) {
  if (CATEGORY_ICONS[slug]) return CATEGORY_ICONS[slug];
  if (departmentSlug === "decor") return Sofa;
  return Puzzle;
}

function SidebarButton({ active, icon: Icon, label, onClick, href, tone = "neutral", badge }) {
  const tones = {
    toys: active ? "bg-[#eef2ff] text-[#4338ca]" : "text-ink-muted hover:bg-white/80 hover:text-ink",
    decor: active ? "bg-[#ecfdf5] text-teal-800" : "text-ink-muted hover:bg-white/80 hover:text-ink",
    sale: active ? "bg-rose-50 text-rose-700" : "text-ink-muted hover:bg-white/80 hover:text-ink",
    neutral: active ? "bg-white text-ink shadow-sm" : "text-ink-muted hover:bg-white/80 hover:text-ink",
  };

  const className = cn(
    "relative flex w-full flex-col items-center gap-1 rounded-2xl px-1.5 py-2.5 text-center transition active:scale-[0.97]",
    tones[tone] || tones.neutral
  );

  const body = (
    <>
      <span
        className={cn(
          "relative grid h-9 w-9 place-items-center rounded-full",
          active ? "bg-white shadow-sm ring-1 ring-black/5" : "bg-transparent"
        )}
      >
        <Icon aria-hidden="true" size={17} strokeWidth={active ? 2.4 : 2.1} />
        {badge ? (
          <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-coral px-1 text-[9px] font-bold text-white">
            {badge}
          </span>
        ) : null}
      </span>
      <span className="font-display text-[10px] font-semibold leading-tight">{label}</span>
      {active ? <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-current opacity-70" aria-hidden="true" /> : null}
    </>
  );

  if (href) {
    return (
      <Link href={href} onClick={onClick} className={className} aria-current={active ? "page" : undefined}>
        {body}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onClick} className={className} aria-pressed={active}>
      {body}
    </button>
  );
}

export function ShopSheet({ departments = [] }) {
  const open = useUi((state) => state.shopOpen);
  const close = useUi((state) => state.closeShop);
  const openCart = useCart((state) => state.openDrawer);
  const cartReady = useCartReady();
  const cartCount = useCart((state) => state.items.reduce((sum, item) => sum + item.qty, 0));
  const cartBadge = cartReady && cartCount > 0 ? (cartCount > 9 ? "9+" : String(cartCount)) : undefined;
  const reduce = useReducedMotion();
  const pathname = usePathname() || "";
  const searchParams = useSearchParams();
  const departmentParam = searchParams?.get("department") || "";

  const tabs = useMemo(
    () =>
      (departments.length ? departments : []).map((d) => ({
        slug: d.slug,
        name: d.name || d.slug,
        categories: d.categories || [],
      })),
    [departments]
  );

  const defaultPanel = useMemo(() => {
    if (pathname.startsWith("/decor") || departmentParam === "decor") return "decor";
    if (pathname.startsWith("/sales")) return "sales";
    if (pathname.startsWith("/account")) return "account";
    if (pathname.startsWith("/wishlist")) return "wishlist";
    if (pathname.startsWith("/track")) return "track";
    if (pathname.startsWith("/toys") || departmentParam === "toys" || pathname.startsWith("/for/") || pathname.startsWith("/age/") || pathname.startsWith("/budget/")) {
      return "toys";
    }
    return tabs[0]?.slug || "toys";
  }, [pathname, departmentParam, tabs]);

  const [panel, setPanel] = useState(defaultPanel);
  const [expandedSlug, setExpandedSlug] = useState(null);

  useEffect(() => {
    if (open) {
      setPanel(defaultPanel);
      setExpandedSlug(null);
    }
  }, [open, defaultPanel]);

  useEffect(() => {
    setExpandedSlug(null);
  }, [panel]);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  const activeDept = tabs.find((t) => t.slug === panel);
  const showingCategories = panel === "toys" || panel === "decor";
  const isDecor = panel === "decor";

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex flex-col bg-[#f4f1eb]"
          initial={{ opacity: reduce ? 1 : 0, y: reduce ? 0 : 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: reduce ? 1 : 0, y: reduce ? 0 : 12 }}
          transition={reduce ? { duration: 0.01 } : { type: "spring", duration: 0.32, bounce: 0 }}
        >
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line/50 bg-white/90 px-3 py-3 backdrop-blur sm:px-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">Masti Mall</p>
              <h2 className="font-display text-lg font-semibold text-ink">Browse menu</h2>
            </div>
            <button
              type="button"
              onClick={close}
              aria-label="Close menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-ink text-white"
            >
              <X aria-hidden="true" size={18} />
            </button>
          </header>

          <div className="flex min-h-0 flex-1">
            {/* Sidebar — all main menu items */}
            <aside
              className="flex w-[4.85rem] shrink-0 flex-col gap-1 overflow-y-auto border-r border-line/50 bg-[#ebe6dc] px-1.5 py-2 sm:w-[5.25rem]"
              aria-label="Menu sections"
            >
              <SidebarButton
                label="Home"
                icon={Home}
                href="/"
                active={pathname === "/" && panel !== "toys" && panel !== "decor"}
                onClick={close}
              />
              <SidebarButton
                label="Toys"
                icon={Gift}
                tone="toys"
                active={panel === "toys"}
                onClick={() => setPanel("toys")}
              />
              <SidebarButton
                label="Decor"
                icon={Sofa}
                tone="decor"
                active={panel === "decor"}
                onClick={() => setPanel("decor")}
              />
              <SidebarButton
                label="Sales"
                icon={Percent}
                tone="sale"
                active={panel === "sales"}
                onClick={() => setPanel("sales")}
              />
              <SidebarButton
                label="Account"
                icon={UserRound}
                active={panel === "account"}
                onClick={() => setPanel("account")}
              />
              <SidebarButton
                label="Wishlist"
                icon={Heart}
                active={panel === "wishlist"}
                onClick={() => setPanel("wishlist")}
              />
              <SidebarButton
                label="Track"
                icon={PackageSearch}
                active={panel === "track"}
                onClick={() => setPanel("track")}
              />
              <SidebarButton
                label="Cart"
                icon={ShoppingBag}
                badge={cartBadge}
                active={panel === "cart"}
                onClick={() => {
                  close();
                  openCart();
                }}
              />
            </aside>

            {/* Content panel */}
            <section className="min-w-0 flex-1 overflow-y-auto px-3 py-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-4">
              {showingCategories && activeDept ? (
                <>
                  <div className="mb-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-muted">
                      {isDecor ? "Home décor" : "Kids toys"}
                    </p>
                    <h3 className="font-display text-xl font-semibold text-ink">{activeDept.name} categories</h3>
                    <p className="mt-0.5 text-xs text-ink-muted">Tap a category to expand its subcategories.</p>
                  </div>

                  <Link
                    href={`/${activeDept.slug}`}
                    onClick={close}
                    className={cn(
                      "mb-3 flex min-h-12 items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 font-display text-sm font-semibold transition active:scale-[0.99]",
                      isDecor
                        ? "border-teal-600/30 bg-[#ecfdf5] text-teal-900"
                        : "border-[#4f46e5]/30 bg-[#eef2ff] text-[#3730a3]"
                    )}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Sparkles size={15} aria-hidden="true" />
                      Shop all {activeDept.name}
                    </span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </Link>

                  {(activeDept.categories || []).length ? (
                    <ul className="space-y-2">
                      {activeDept.categories.map((category) => {
                        const Icon = categoryIcon(category.slug, activeDept.slug);
                        const children = category.children || [];
                        const hasChildren = children.length > 0;
                        const href = `/${activeDept.slug}/${category.slug}`;
                        const expanded = expandedSlug === category.slug;
                        const isActive =
                          pathname === href ||
                          pathname.startsWith(`${href}/`) ||
                          children.some((child) => pathname.includes(`/${category.slug}/${child.slug}`));

                        return (
                          <li
                            key={category.id || category.slug}
                            className={cn(
                              "overflow-hidden rounded-2xl border bg-white shadow-[0_8px_20px_-16px_rgba(15,23,42,0.35)] transition",
                              expanded
                                ? isDecor
                                  ? "border-teal-500/35 ring-1 ring-teal-500/10"
                                  : "border-brand/35 ring-1 ring-brand/10"
                                : isActive
                                  ? "border-brand/30"
                                  : "border-line/55"
                            )}
                          >
                            <div className="flex items-stretch">
                              {hasChildren ? (
                                <button
                                  type="button"
                                  aria-expanded={expanded}
                                  onClick={() => setExpandedSlug(expanded ? null : category.slug)}
                                  className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left transition active:bg-canvas"
                                >
                                  <CategoryGlyph category={category} Icon={Icon} isDecor={isDecor} />
                                  <span className="min-w-0 flex-1">
                                    <span className="block font-display text-[15px] font-semibold text-ink">{category.name}</span>
                                    <span className="text-[11px] text-ink-muted">
                                      {children.length} subcategor{children.length === 1 ? "y" : "ies"}
                                    </span>
                                  </span>
                                  <ChevronDown
                                    size={18}
                                    className={cn(
                                      "shrink-0 text-ink-muted transition-transform duration-200",
                                      expanded && "rotate-180 text-ink"
                                    )}
                                    aria-hidden="true"
                                  />
                                </button>
                              ) : (
                                <Link
                                  href={href}
                                  prefetch={false}
                                  onClick={close}
                                  className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left transition active:bg-canvas"
                                >
                                  <CategoryGlyph category={category} Icon={Icon} isDecor={isDecor} />
                                  <span className="min-w-0 flex-1 font-display text-[15px] font-semibold text-ink">
                                    {category.name}
                                  </span>
                                  <ChevronRight size={16} className="shrink-0 text-ink-muted" aria-hidden="true" />
                                </Link>
                              )}
                            </div>

                            <AnimatePresence initial={false}>
                              {hasChildren && expanded ? (
                                <motion.div
                                  key={`${category.slug}-subs`}
                                  initial={reduce ? false : { height: 0, opacity: 0 }}
                                  animate={{ height: "auto", opacity: 1 }}
                                  exit={reduce ? undefined : { height: 0, opacity: 0 }}
                                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                                  className="overflow-hidden"
                                >
                                  <div
                                    className={cn(
                                      "border-t px-2.5 pb-2.5 pt-2",
                                      isDecor ? "border-teal-500/15 bg-[#f0fdfa]/70" : "border-brand/10 bg-[#f8f7ff]"
                                    )}
                                  >
                                    <Link
                                      href={href}
                                      prefetch={false}
                                      onClick={close}
                                      className={cn(
                                        "mb-2 flex min-h-10 items-center justify-between gap-2 rounded-xl px-2.5 text-[13px] font-semibold transition active:scale-[0.99]",
                                        isDecor ? "bg-white/80 text-teal-900" : "bg-white/80 text-[#3730a3]"
                                      )}
                                    >
                                      <span className="inline-flex items-center gap-1.5">
                                        <Sparkles size={13} aria-hidden="true" />
                                        Shop all {category.name}
                                      </span>
                                      <ChevronRight size={14} aria-hidden="true" />
                                    </Link>
                                    <ul className="grid gap-1.5">
                                      {children.map((child) => {
                                        const ChildIcon = categoryIcon(child.slug, activeDept.slug);
                                        const childHref = `/${activeDept.slug}/${category.slug}/${child.slug}`;
                                        const childActive = pathname === childHref || pathname.startsWith(`${childHref}/`);
                                        return (
                                          <li key={child.id || child.slug}>
                                            <Link
                                              href={childHref}
                                              prefetch={false}
                                              onClick={close}
                                              aria-current={childActive ? "page" : undefined}
                                              className={cn(
                                                "flex min-h-12 items-center gap-2.5 rounded-xl border px-2.5 py-2 transition active:scale-[0.99]",
                                                childActive
                                                  ? "border-brand/35 bg-white shadow-sm"
                                                  : "border-transparent bg-white/70 hover:border-line/60 hover:bg-white"
                                              )}
                                            >
                                              <span
                                                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-base leading-none"
                                                style={{
                                                  backgroundColor:
                                                    child.color || category.color || (isDecor ? "#ecfdf5" : "#eef2ff"),
                                                }}
                                              >
                                                {child.emoji || (
                                                  <ChildIcon size={15} className="text-ink" aria-hidden="true" />
                                                )}
                                              </span>
                                              <span className="min-w-0 flex-1 font-display text-[13px] font-semibold leading-snug text-ink">
                                                {child.name}
                                              </span>
                                              <ChevronRight size={14} className="shrink-0 text-ink-muted" aria-hidden="true" />
                                            </Link>
                                          </li>
                                        );
                                      })}
                                    </ul>
                                  </div>
                                </motion.div>
                              ) : null}
                            </AnimatePresence>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="rounded-2xl border border-dashed border-line bg-white/70 px-4 py-8 text-center text-sm text-ink-muted">
                      No categories in this section yet.
                    </p>
                  )}
                </>
              ) : null}

              {panel === "sales" ? (
                <PanelCard
                  title="Sale deals"
                  text="All discounted toys and décor in one place."
                  href="/sales"
                  icon={Percent}
                  tone="sale"
                  cta="Browse sales"
                  onClick={close}
                />
              ) : null}

              {panel === "account" ? (
                <PanelCard
                  title="Your account"
                  text="Orders, profile, and saved checkout details."
                  href="/account"
                  icon={UserRound}
                  cta="Open account"
                  onClick={close}
                />
              ) : null}

              {panel === "wishlist" ? (
                <PanelCard
                  title="Wishlist"
                  text="Items you saved for later."
                  href="/wishlist"
                  icon={Heart}
                  cta="Open wishlist"
                  onClick={close}
                />
              ) : null}

              {panel === "track" ? (
                <PanelCard
                  title="Track order"
                  text="Use your order number and checkout phone."
                  href="/track"
                  icon={PackageSearch}
                  cta="Track an order"
                  onClick={close}
                />
              ) : null}

              {!showingCategories && !["sales", "account", "wishlist", "track"].includes(panel) ? (
                <PanelCard
                  title="Welcome"
                  text="Pick Toys or Decor from the left to browse categories."
                  href="/"
                  icon={Home}
                  cta="Go home"
                  onClick={close}
                />
              ) : null}
            </section>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function CategoryGlyph({ category, Icon, isDecor }) {
  return (
    <span
      className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-xl leading-none"
      style={{ backgroundColor: category.color || (isDecor ? "#ecfdf5" : "#eef2ff") }}
    >
      {category.emoji || <Icon size={18} className="text-ink" aria-hidden="true" />}
    </span>
  );
}

function PanelCard({ title, text, href, icon: Icon, cta, onClick, tone = "neutral" }) {
  const tones = {
    sale: "border-rose-400/35 bg-rose-50 text-rose-800",
    neutral: "border-line/60 bg-white text-ink",
  };

  return (
    <div className={cn("rounded-3xl border p-4 shadow-sm", tones[tone] || tones.neutral)}>
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/80 ring-1 ring-black/5">
        <Icon aria-hidden="true" size={20} strokeWidth={2.2} />
      </span>
      <h3 className="mt-3 font-display text-xl font-semibold">{title}</h3>
      <p className="mt-1 text-sm opacity-80">{text}</p>
      <Link
        href={href}
        onClick={onClick}
        className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-ink px-4 font-display text-sm font-semibold text-white"
      >
        {cta}
        <ChevronRight size={15} aria-hidden="true" />
      </Link>
    </div>
  );
}
