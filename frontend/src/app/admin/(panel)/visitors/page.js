"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronRight, MessageCircle, Phone, RefreshCw, ShoppingCart } from "@/components/icons";
import { Badge, Card, CardHeader, PageHeader, StatCard } from "@/components/admin/ui";
import { adminFetch } from "@/lib/admin";
import { cn } from "@/lib/cn";
import { whatsappChatUrl } from "@/lib/phone";
import { Avatar } from "@/components/admin/visitors/Avatar";
import { DEVICE_LABEL, pageName, pkTime, timeAgo } from "@/components/admin/visitors/bits";
import { DateRangeFilter, presetRange, rangeFromSearch } from "@/components/admin/DateRangeFilter";

/** Visitor history is big, so there is no "All time" here. */
const VISITOR_PRESETS = ["today", "yesterday", "7d", "30d", "month", "lastMonth"];

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "people", label: "Visitors" },
  { id: "leads", label: "Hot leads" },
];

const FILTERS = [
  { id: "", label: "All" },
  { id: "known", label: "Known people" },
  { id: "cart", label: "Added to cart, no order" },
  { id: "ordered", label: "Ordered" },
  { id: "returning", label: "Came back" },
  { id: "blocked", label: "Blacklisted" },
];

async function fetchTab(tab, range, filter) {
  const q = `from=${range.from}&to=${range.to}`;
  try {
    if (tab === "overview") return { overview: await adminFetch(`/admin/visitors/overview?${q}`) };
    if (tab === "people") return { people: await adminFetch(`/admin/visitors/list?${q}&filter=${filter}&limit=100`) };
    return { leads: await adminFetch("/admin/visitors/leads?days=7") };
  } catch (error) {
    return { error: error.message };
  }
}

export default function AdminVisitorsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
      <AdminVisitorsPageInner />
    </Suspense>
  );
}

function AdminVisitorsPageInner() {
  // Links: ?range=today|7d|30d, ?from=…&to=…, ?filter=known|cart|ordered|returning|blocked, ?tab=people|leads
  const searchParams = useSearchParams();
  const urlFilter = FILTERS.some((f) => f.id && f.id === searchParams.get("filter")) ? searchParams.get("filter") : "";
  const [tab, setTab] = useState(() => {
    const wanted = searchParams.get("tab");
    if (TABS.some((t) => t.id === wanted)) return wanted;
    return urlFilter ? "people" : "overview";
  });
  const [range, setRange] = useState(() => {
    const picked = rangeFromSearch(searchParams, presetRange("today"));
    return picked.from ? picked : presetRange("today");
  });
  const [filter, setFilter] = useState(urlFilter);
  const [data, setData] = useState({});
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const key = `${tab}|${range.from}|${range.to}|${filter}|${tick}`;

  function openPeople(nextFilter) {
    setFilter(nextFilter);
    setTab("people");
  }

  const apply = useCallback((next) => {
    if (next.error) return setError(next.error);
    setError("");
    setData((current) => ({ ...current, ...next }));
  }, []);

  useEffect(() => {
    let alive = true;
    const [t, from, to, f] = key.split("|");
    fetchTab(t, { from, to }, f).then((next) => {
      if (alive) apply(next);
    });
    return () => {
      alive = false;
    };
  }, [key, apply]);

  // Keep "live now" fresh while the page is open.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") setTick((n) => n + 1);
    }, 60000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div>
      <PageHeader
        title="Visitors"
        description="Who came to the store, where from, and what they did."
        actions={
          <button
            type="button"
            onClick={() => setTick((n) => n + 1)}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw size={15} aria-hidden="true" /> Refresh
          </button>
        }
      />

      <div className="mb-3 flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn("h-10 shrink-0 rounded-lg px-3.5 text-sm font-semibold transition", tab === t.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900")}
          >
            {t.label}
            {t.id === "leads" && data.leads?.leads?.length ? (
              <span className="ml-1.5 rounded-full bg-rose-100 px-1.5 py-0.5 text-[11px] text-rose-700">{data.leads.leads.length}</span>
            ) : null}
          </button>
        ))}
      </div>

      {tab !== "leads" ? (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <DateRangeFilter
            value={range}
            onChange={(next) => setRange(next.from ? next : presetRange("today"))}
            presets={VISITOR_PRESETS}
            align="left"
            className="w-full min-[420px]:w-64"
          />
          {/* One-tap shortcuts for the ranges used most. */}
          <div className="flex gap-1.5">
            {["today", "7d", "30d"].map((id) => {
              const chip = presetRange(id);
              const on = range.preset === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setRange(chip)}
                  aria-pressed={on}
                  className={cn("h-9 rounded-full px-3 text-sm font-semibold transition", on ? "bg-indigo-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50")}
                >
                  {id === "today" ? "Today" : id === "7d" ? "7 days" : "30 days"}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {error ? <p className="mb-3 text-sm text-rose-600">{error}</p> : null}

      {tab === "overview" ? (
        data.overview ? <Overview o={data.overview} onOpenList={openPeople} /> : <Loading />
      ) : tab === "people" ? (
        <People list={data.people} filter={filter} onFilter={setFilter} />
      ) : data.leads ? (
        <Leads leads={data.leads.leads} />
      ) : (
        <Loading />
      )}
    </div>
  );
}

function Loading() {
  return <p className="text-sm text-slate-500">Loading…</p>;
}

/* ---------------- overview ---------------- */

/** Funnel steps that have a matching filter in the visitor list. */
const FUNNEL_FILTER = { visit: "", cart: "cart", order: "ordered" };

function Overview({ o, onOpenList }) {
  const top = Math.max(1, o.funnel[0]?.count || 0);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Visitors" value={o.totals.visitors} hint={`${o.totals.pages} pages opened`} tone="indigo" onClick={() => onOpenList("")} />
        <StatCard
          label="Live now"
          value={o.totals.live}
          hint="On the store in the last 5 min"
          tone="emerald"
          onClick={() => document.getElementById("live-now")?.scrollIntoView({ behavior: "smooth", block: "start" })}
        />
        <StatCard label="Known people" value={o.totals.known} hint="Signed in or gave their phone" tone="sky" onClick={() => onOpenList("known")} />
        <StatCard label="Came back" value={o.totals.returning} hint="Had visited before" tone="amber" onClick={() => onOpenList("returning")} />
      </div>

      {o.live.length ? (
        <Card className="scroll-mt-20">
          <span id="live-now" className="block scroll-mt-20" />
          <CardHeader title="On the store right now" />
          <ul className="divide-y divide-slate-100">
            {o.live.map((v) => (
              <li key={v.visitorId}>
                <Link href={`/admin/visitors/${v.visitorId}`} className="flex items-center gap-3 px-3 py-2.5 hover:bg-slate-50 sm:px-4">
                  <span className="relative flex h-2.5 w-2.5 shrink-0">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900">{v.label}</span>
                    <span className="block truncate text-xs text-slate-500">
                      on {pageName(v.path)}
                      {v.city ? ` · ${v.city}` : ""}
                      {v.device ? ` · ${DEVICE_LABEL[v.device] || v.device}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-slate-400">{timeAgo(v.lastSeenAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card>
        <CardHeader title="From visit to order" description="How many visitors reached each step. The biggest drop is where you lose people." />
        <ul className="grid gap-3 p-3 sm:p-4">
          {o.funnel.map((step, i) => {
            const prev = i ? o.funnel[i - 1].count : 0;
            const drop = i && prev ? Math.round(100 - (step.count / prev) * 100) : 0;
            return (
              <li key={step.key}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  {FUNNEL_FILTER[step.key] !== undefined ? (
                    <button
                      type="button"
                      onClick={() => onOpenList(FUNNEL_FILTER[step.key])}
                      className="cursor-pointer font-semibold text-slate-800 underline-offset-2 hover:text-indigo-700 hover:underline"
                    >
                      {step.label}
                    </button>
                  ) : (
                    <span className="font-semibold text-slate-800">{step.label}</span>
                  )}
                  <span className="tabular-nums text-slate-700">
                    <b>{step.count}</b>
                    {i && prev ? <span className={cn("ml-2 text-xs", drop >= 70 ? "font-semibold text-rose-600" : "text-slate-400")}>−{drop}%</span> : null}
                  </span>
                </div>
                <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-indigo-500" style={{ width: `${Math.max(step.count ? 2 : 0, Math.round((step.count / top) * 100))}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <Breakdown title="Where they came from" rows={o.sources} />
        <Breakdown title="Device" rows={o.devices.map((d) => ({ ...d, name: DEVICE_LABEL[d.name] || d.name }))} />
      </div>
      <Breakdown title="City" rows={o.cities} note="Approximate, from the internet connection." />

      <Card>
        <CardHeader title="Products people looked at" description="A toy that many view but few add to cart may need a better price, photo or description." />
        {!o.products.length ? (
          <p className="p-4 text-sm text-slate-500">No product views in these dates yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
                  <th className="w-full px-3 py-2 font-semibold sm:px-4">Product</th>
                  <th className="px-2 py-2 text-right font-semibold">Viewed</th>
                  <th className="whitespace-nowrap px-2 py-2 text-right font-semibold">To cart</th>
                  <th className="px-3 py-2 text-right font-semibold sm:px-4">Bought</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {o.products.map((p) => (
                  <tr key={p.id}>
                    <td className="w-full max-w-0 truncate px-3 py-2.5 font-semibold text-slate-800 sm:px-4">{p.title}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums">{p.viewers}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums">{p.addedToCart}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums sm:px-4">{p.bought}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <button type="button" onClick={() => onOpenList("")} className="inline-flex items-center justify-center gap-1 py-2 text-sm font-semibold text-indigo-600">
        See every visitor and their path <ChevronRight size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

function Breakdown({ title, rows, note }) {
  const top = Math.max(1, ...rows.map((r) => r.visitors));
  return (
    <Card>
      <CardHeader title={title} description={note} />
      {!rows.length ? (
        <p className="p-4 text-sm text-slate-500">Nothing yet.</p>
      ) : (
        <ul className="grid gap-2.5 p-3 sm:p-4">
          {rows.map((r) => (
            <li key={r.name}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-semibold text-slate-800">{r.name}</span>
                <span className="shrink-0 text-xs text-slate-500">
                  <b className="text-sm text-slate-900">{r.visitors}</b> visitors · {r.carts} cart · {r.orders} order{r.orders === 1 ? "" : "s"}
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-sky-400" style={{ width: `${Math.round((r.visitors / top) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/* ---------------- visitors list ---------------- */

function People({ list, filter, onFilter }) {
  return (
    <Card>
      <div className="flex gap-1.5 overflow-x-auto border-b border-slate-100 p-2.5">
        {FILTERS.map((f) => (
          <button
            key={f.id || "all"}
            type="button"
            onClick={() => onFilter(f.id)}
            className={cn("h-8 shrink-0 rounded-full px-3 text-xs font-semibold", filter === f.id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600")}
          >
            {f.label}
          </button>
        ))}
      </div>
      {!list ? (
        <p className="p-4 text-sm text-slate-500">Loading…</p>
      ) : !list.items.length ? (
        <p className="p-4 text-sm text-slate-500">No visitors here yet.</p>
      ) : (
        <>
          <p className="px-3 pt-2.5 text-xs text-slate-500 sm:px-4">
            {list.total} visitor{list.total === 1 ? "" : "s"}
            {list.total > list.items.length ? ` · showing the latest ${list.items.length}` : ""}
          </p>
          <ul className="divide-y divide-slate-100">
            {list.items.map((v) => (
              <li key={v.visitorId}>
                <Link href={`/admin/visitors/${v.visitorId}`} className="flex items-center gap-3 px-3 py-3 hover:bg-slate-50 sm:px-4">
                  <Avatar v={v} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-slate-900">{v.label}</span>
                      {v.live ? <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" title="On the store now" /> : null}
                    </span>
                    <span className="block truncate text-xs text-slate-500">
                      {[v.source, DEVICE_LABEL[v.device] || v.device, v.city].filter(Boolean).join(" · ") || "Unknown source"}
                      {` · ${v.pages} page${v.pages === 1 ? "" : "s"}`}
                    </span>
                    <span className="mt-1 flex flex-wrap gap-1">
                      {v.ordered ? <Badge tone="green">Ordered</Badge> : v.reachedCheckout ? <Badge tone="amber">Reached checkout</Badge> : v.addedToCart ? <Badge tone="amber">Added to cart</Badge> : null}
                      {v.blocked ? <Badge tone="rose">Blacklisted</Badge> : null}
                      {v.totalDays > 1 ? <Badge tone="indigo">Visit #{v.totalDays}</Badge> : null}
                      {v.phone ? <Badge tone="slate">{v.phone}</Badge> : null}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-xs text-slate-400">
                    {pkTime(v.lastSeenAt)}
                    <ChevronRight size={16} className="ml-auto mt-1 text-slate-300" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

/* ---------------- hot leads ---------------- */

function Leads({ leads }) {
  if (!leads.length) {
    return (
      <Card className="p-4">
        <p className="text-sm text-slate-500">
          No hot leads in the last 7 days. A hot lead is someone we know (signed in or typed their phone at checkout) who added toys to the cart but has not ordered.
        </p>
      </Card>
    );
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <p className="text-sm text-slate-500">Known people who added toys to their cart in the last 7 days but did not order. A quick call or WhatsApp often wins the sale.</p>
      {leads.map((l) => {
        const wa = whatsappChatUrl(l.phone, `Assalam o Alaikum${l.name ? ` ${l.name.split(" ")[0]}` : ""}! This is Masti Mall. We saw you liked ${l.items[0]?.title || "some toys"}. Can we help you place the order?`);
        return (
          <Card key={l.visitorId} className="p-3 sm:p-4">
            <div className="flex items-start gap-3">
              <Avatar v={l} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900">
                  {l.label} {l.reachedCheckout ? <Badge tone="rose">Left at checkout</Badge> : <Badge tone="amber">Added to cart</Badge>}
                </p>
                <p className="text-xs text-slate-500">
                  {[l.phone, l.email].filter(Boolean).join(" · ")}
                  {l.city ? ` · ${l.city}` : ""}
                  {l.source ? ` · from ${l.source}` : ""} · seen {timeAgo(l.lastSeenAt)}
                </p>
                {l.items.length ? (
                  <ul className="mt-2 grid gap-1 text-sm text-slate-700">
                    {l.items.map((i) => (
                      <li key={i.title} className="flex items-center gap-1.5">
                        <ShoppingCart size={13} className="shrink-0 text-slate-400" aria-hidden="true" />
                        <span className="truncate">
                          {i.qty} × {i.title}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {l.phone ? (
                <a href={`tel:${l.phone}`} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700">
                  <Phone size={15} aria-hidden="true" /> Call
                </a>
              ) : null}
              {wa ? (
                <a href={wa} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-sm font-semibold text-white">
                  <MessageCircle size={15} aria-hidden="true" /> WhatsApp
                </a>
              ) : null}
              <Link href={`/admin/visitors/${l.visitorId}`} className="inline-flex h-10 items-center gap-1 rounded-lg px-3 text-sm font-semibold text-indigo-600">
                Their path <ChevronRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
