"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  CreditCard,
  Eye,
  Laptop,
  LogIn,
  MapPin,
  MessageCircle,
  MousePointerClick,
  Navigation,
  Phone,
  RefreshCw,
  Search,
  ShoppingCart,
  Smartphone,
  Trash2,
} from "@/components/icons";
import { Badge, Card } from "@/components/admin/ui";
import { adminFetch, formatMoney } from "@/lib/admin";
import { cn } from "@/lib/cn";
import { whatsappChatUrl } from "@/lib/phone";
import { Avatar } from "@/components/admin/visitors/Avatar";
import { BlockVisitor } from "@/components/admin/visitors/BlockVisitor";
import { DEVICE_LABEL, duration, pageName, pkDate, pkTime, timeAgo } from "@/components/admin/visitors/bits";
import { useAdminCrumb } from "@/lib/adminCrumbs";

const LOOK = {
  page: { icon: MousePointerClick, dot: "bg-slate-100 text-slate-500" },
  product: { icon: Eye, dot: "bg-sky-100 text-sky-700" },
  search: { icon: Search, dot: "bg-violet-100 text-violet-700" },
  checkout: { icon: CreditCard, dot: "bg-amber-100 text-amber-700", row: "bg-amber-50/60" },
  checkout_phone: { icon: Phone, dot: "bg-amber-100 text-amber-800", row: "bg-amber-50/60" },
  add_cart: { icon: ShoppingCart, dot: "bg-emerald-100 text-emerald-700", row: "bg-emerald-50/60" },
  remove_cart: { icon: Trash2, dot: "bg-rose-100 text-rose-600" },
  signin: { icon: LogIn, dot: "bg-indigo-100 text-indigo-700", row: "bg-indigo-50/60" },
  order: { icon: CheckCircle2, dot: "bg-emerald-600 text-white", row: "bg-emerald-50" },
};

const AUTO_REFRESH_MS = 30000;

/** Page titles come as "Account · Masti Mall": keep the useful part. */
function cleanTitle(title = "") {
  return title.replace(/\s*[·|–-]\s*Masti Mall.*$/i, "").trim();
}

function describe(e) {
  switch (e.type) {
    case "product":
      return { text: cleanTitle(e.title) || pageName(e.path), label: "Viewed product" };
    case "search":
      return { text: e.query ? `“${e.query}”` : "Opened search", label: "Searched" };
    case "checkout":
      return { text: "Opened checkout", label: "Checkout" };
    case "checkout_phone":
      return { text: "Typed their phone number", label: "Checkout" };
    case "add_cart":
      return { text: `${e.qty > 1 ? `${e.qty} × ` : ""}${e.title}`, label: "Added to cart" };
    case "remove_cart":
      return { text: e.title, label: "Removed from cart" };
    case "signin":
      return { text: e.title || "Signed in", label: "Account" };
    case "order":
      return { text: `${e.ref || e.title}${e.value ? ` · ${formatMoney(e.value)}` : ""}`, label: "Placed an order" };
    default:
      return { text: pageName(e.path, cleanTitle(e.title)), label: "" };
  }
}

/**
 * Same page opened several times in a row (refreshes, back-and-forth) becomes one row with a count
 * and the time added up. Input is oldest first; output is newest first.
 */
function tidy(events) {
  const rows = [];
  for (const e of events) {
    const last = rows[rows.length - 1];
    if (last && e.type === "page" && last.type === "page" && last.path === e.path) {
      last.count += 1;
      last.seconds = (last.seconds || 0) + (e.seconds || 0) || null;
      last.lastAt = e.at;
      continue;
    }
    rows.push({ ...e, count: 1, lastAt: e.at });
  }
  return rows.reverse();
}

function daySummary(events) {
  const pages = events.filter((e) => ["page", "product", "search", "checkout"].includes(e.type)).length;
  const products = new Set(events.filter((e) => e.type === "product").map((e) => e.path)).size;
  const carts = events.filter((e) => e.type === "add_cart").length;
  const seconds = events.reduce((sum, e) => sum + (e.seconds || 0), 0);
  return { pages, products, carts, seconds };
}

export default function VisitorPage({ params }) {
  const { visitorId } = use(params);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [tick, setTick] = useState(0);
  useAdminCrumb(data?.visitor?.name || "");

  const refresh = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    let alive = true;
    const start = window.setTimeout(() => alive && setBusy(true), 0);
    adminFetch(`/admin/visitors/${encodeURIComponent(visitorId)}`)
      .then((res) => {
        if (!alive) return;
        setData(res);
        setError("");
        setUpdatedAt(new Date());
      })
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setBusy(false));
    return () => {
      alive = false;
      window.clearTimeout(start);
    };
  }, [visitorId, tick]);

  // While they are on the store, keep their path up to date.
  const live = Boolean(data?.visitor?.live);
  useEffect(() => {
    if (!live) return undefined;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, AUTO_REFRESH_MS);
    return () => window.clearInterval(id);
  }, [live, refresh]);

  return (
    <div className="mx-auto min-w-0 max-w-6xl">
      <div className="mb-3 flex items-center justify-between gap-3">
        <Link href="/admin/visitors" className="inline-flex h-10 items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-800">
          <ArrowLeft size={16} aria-hidden="true" /> All visitors
        </Link>
        <div className="flex items-center gap-2">
          {updatedAt ? (
            <span className="hidden text-xs text-slate-400 sm:inline">
              Updated {pkTime(updatedAt)}
              {live ? " · updates every 30s" : ""}
            </span>
          ) : null}
          <button
            type="button"
            onClick={refresh}
            disabled={busy}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw size={15} className={cn(busy && "animate-spin")} aria-hidden="true" /> Refresh
          </button>
        </div>
      </div>
      {error && !data ? (
        <p className="text-sm text-rose-600">{error}</p>
      ) : !data ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : (
        <Visitor data={data} onChanged={refresh} />
      )}
    </div>
  );
}

function Visitor({ data, onChanged }) {
  const v = data.visitor;
  const wa = whatsappChatUrl(v.phone, `Assalam o Alaikum${v.name ? ` ${v.name.split(" ")[0]}` : ""}! This is Masti Mall.`);
  const activeCart = data.carts.find((c) => c.status === "active" && c.items.length);
  const DeviceIcon = v.device === "computer" ? Laptop : Smartphone;
  const facts = [
    { icon: CalendarDays, label: "First visit", value: pkDate(v.firstDay) },
    { icon: Clock3, label: "Days visited", value: `${v.totalDays} day${v.totalDays === 1 ? "" : "s"}` },
    { icon: Navigation, label: "Came from", value: [v.source, v.campaign].filter(Boolean).join(" · ") || "Unknown" },
    { icon: DeviceIcon, label: "Device", value: [DEVICE_LABEL[v.device] || v.device, v.os, v.browser].filter(Boolean).join(" · ") || "Unknown" },
    { icon: MapPin, label: "City", value: [v.city, v.region].filter(Boolean).join(", ") || "Unknown" },
    ...(v.browsers > 1 ? [{ icon: Smartphone, label: "Devices used", value: `${v.browsers} phones / computers` }] : []),
  ];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      {/* left: who they are */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:sticky lg:top-4">
        <Card className="overflow-hidden">
          <div className="bg-gradient-to-br from-indigo-50 via-white to-white p-4">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Avatar v={v} size="h-14 w-14" />
                {v.live ? <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full bg-emerald-500 ring-2 ring-white" title="On the store now" /> : null}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-lg font-semibold text-slate-900">{v.label}</p>
                <p className="text-xs font-medium text-slate-500">
                  {v.blocked ? <span className="mr-1 rounded-full bg-rose-100 px-1.5 py-0.5 font-semibold text-rose-700">Blacklisted</span> : null}
                  {v.live ? <span className="text-emerald-700">On the store now</span> : v.signedIn ? "Customer" : "Guest visitor"}
                  {v.google ? " · Signs in with Google" : ""}
                </p>
              </div>
            </div>
            {v.phone || v.email ? (
              <div className="mt-3 grid gap-1 text-sm">
                {v.phone ? <p className="font-semibold tabular-nums text-slate-800">{v.phone}</p> : null}
                {v.email ? <p className="truncate text-slate-500">{v.email}</p> : null}
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">Not signed in and no phone given yet.</p>
            )}
            {v.phone ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <a href={`tel:${v.phone}`} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50">
                  <Phone size={15} aria-hidden="true" /> Call
                </a>
                {wa ? (
                  <a href={wa} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 text-sm font-semibold text-white hover:bg-emerald-700">
                    <MessageCircle size={15} aria-hidden="true" /> WhatsApp
                  </a>
                ) : null}
              </div>
            ) : null}
            <BlockVisitor
              visitorId={v.visitorId}
              blocked={v.blocked}
              isAdmin={v.isAdmin}
              name={v.label}
              onChanged={onChanged}
              className="mt-3"
            />
          </div>
          <dl className="grid grid-cols-2 gap-px border-t border-slate-100 bg-slate-100 lg:grid-cols-1">
            {facts.map((f) => (
              <div key={f.label} className="flex min-w-0 items-start gap-2.5 bg-white px-4 py-2.5">
                <f.icon size={15} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{f.label}</dt>
                  <dd className="break-words text-sm font-semibold text-slate-800">{f.value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </Card>

        {activeCart ? (
          <Card>
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <ShoppingCart size={16} className="text-emerald-600" aria-hidden="true" /> In their cart now
              </p>
              <span className="text-xs text-slate-400">{timeAgo(activeCart.lastSeenAt)}</span>
            </div>
            <ul className="divide-y divide-slate-100 text-sm">
              {activeCart.items.map((i) => (
                <li key={i.title} className="flex gap-2 px-4 py-2">
                  <span className="shrink-0 font-semibold tabular-nums text-slate-500">{i.qty}×</span>
                  <span className="min-w-0 truncate text-slate-800">{i.title}</span>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        {data.orders.length ? (
          <Card>
            <p className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">
              Orders <span className="font-normal text-slate-400">({data.orders.length})</span>
            </p>
            <ul className="divide-y divide-slate-100 text-sm">
              {data.orders.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                  <Link href={`/admin/orders?q=${o.orderNumber}`} className="font-semibold text-indigo-600 hover:underline">
                    {o.orderNumber}
                  </Link>
                  <span className="flex items-center gap-2">
                    <span className="tabular-nums text-slate-700">{formatMoney(o.total)}</span>
                    <Badge tone={o.status === "delivered" ? "green" : o.status === "cancelled" || o.status === "returned" ? "rose" : "amber"}>{o.status}</Badge>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
      </div>

      {/* right: what they did, newest first */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <Navigation size={17} className="text-indigo-500" aria-hidden="true" /> Their path <span className="text-sm font-normal text-slate-400">· latest first</span>
        </h2>
        {!data.timeline.length ? (
          <Card className="p-4">
            <p className="text-sm text-slate-500">No detailed history yet. Pages are recorded from now on.</p>
          </Card>
        ) : (
          data.timeline.map((day) => <Day key={day.day} day={day} />)
        )}
      </div>
    </div>
  );
}

function Day({ day }) {
  const rows = tidy(day.events);
  const sum = daySummary(day.events);
  const chips = [
    `${sum.pages} page${sum.pages === 1 ? "" : "s"}`,
    sum.products ? `${sum.products} product${sum.products === 1 ? "" : "s"}` : "",
    sum.carts ? `${sum.carts} added to cart` : "",
    sum.seconds ? `${duration(sum.seconds)} on store` : "",
  ].filter(Boolean);
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-slate-100 bg-slate-50/70 px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">{pkDate(day.day)}</p>
          <p className="text-xs text-slate-500">{[day.source && `from ${day.source}`, DEVICE_LABEL[day.device] || day.device, day.city].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <span key={c} className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
              {c}
            </span>
          ))}
        </div>
      </div>
      <ol className="px-2 py-2 sm:px-3">
        {rows.map((e, i) => {
          const look = LOOK[e.type] || LOOK.page;
          const Icon = look.icon;
          const { text, label } = describe(e);
          const plain = e.type === "page";
          return (
            <li key={`${e.at}-${i}`} className="relative flex gap-3 rounded-xl px-2 py-2">
              {i < rows.length - 1 ? <span className="absolute left-[23px] top-10 h-[calc(100%-1.75rem)] w-px bg-slate-200" aria-hidden="true" /> : null}
              <span className={cn("relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full", look.dot)}>
                <Icon size={15} aria-hidden="true" />
              </span>
              <div className={cn("min-w-0 flex-1 rounded-lg px-2.5 py-1.5", look.row)}>
                {label ? <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p> : null}
                <p className={cn("text-sm", plain ? "text-slate-700" : "font-semibold text-slate-900")}>
                  {text}
                  {e.count > 1 ? <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-500">×{e.count}</span> : null}
                </p>
              </div>
              <div className="shrink-0 pt-1.5 text-right text-xs text-slate-400">
                <p className="font-semibold text-slate-500">{pkTime(e.count > 1 ? e.lastAt : e.at)}</p>
                {e.seconds ? <p>{duration(e.seconds)}</p> : null}
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
