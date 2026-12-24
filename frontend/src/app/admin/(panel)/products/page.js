"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Eye, EyeOff, Globe, Package, PackageOpen, Pencil, Plus, Search, Tag, Trash2, TrendingDown, Users } from "@/components/icons";
import {
  AdminButton,
  AdminInput,
  AdminSelect,
  Badge,
  Card,
  DataTable,
  PageHeader,
  Pagination,
  StatCard,
} from "@/components/admin/ui";
import { adminFetch, adminMutate, formatMoney } from "@/lib/admin";
import { ALL_TIME, DateRangeFilter, applyRange, rangeFromSearch } from "@/components/admin/DateRangeFilter";
import { cn } from "@/lib/cn";
import { confirmAction, notify } from "@/components/admin/dialogs";

function ActionBtn({ href, onClick, disabled, tone = "slate", children, title, label }) {
  const tones = {
    slate: "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50",
    indigo: "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100",
    amber: "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100",
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
    rose: "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100",
  };
  const className = cn(
    "inline-flex h-11 min-w-11 cursor-pointer whitespace-nowrap items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 lg:h-8 lg:min-w-0",
    tones[tone] || tones.slate
  );

  if (href) {
    return (
      <Link href={href} className={className} title={title}>
        {children}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onClick} disabled={disabled} className={className} title={title} aria-label={label}>
      {children}
    </button>
  );
}

function statusTone(status) {
  if (status === "active") return "green";
  if (status === "draft") return "amber";
  return "slate";
}

function statusLabel(status) {
  if (status === "active") return "Visible";
  if (status === "draft") return "Hidden";
  if (status === "archived") return "Archived";
  return status;
}

/** Profit per delivered order at today's costs, when the buying price is known. */
function ProfitTag({ profit }) {
  if (!profit) return null;
  const tone =
    profit.status === "good"
      ? "bg-emerald-50 text-emerald-700"
      : profit.status === "low"
        ? "bg-amber-50 text-amber-700"
        : "bg-rose-50 text-rose-700";
  const amount = profit.profit < 0 ? -Math.round(-profit.profit) : Math.round(profit.profit);
  return (
    <span
      className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${tone}`}
      title={`Target ${formatMoney(profit.profitTarget)} · suggested price ${formatMoney(profit.suggestedPrice)}`}
    >
      {amount < 0 ? `Loss ${formatMoney(-amount)}` : `Profit ${formatMoney(amount)}`}
    </span>
  );
}

const STATUS_VALUES = new Set(["active", "draft", "archived"]);
/** Quick filters kept in one slot: stock, sale, and Google readiness ("google" = needs work, "google-weak", "google-improve"). */
const QUICK_VALUES = ["low", "out", "sale", "google", "google-weak", "google-improve"];

const GOOGLE_LOOK = {
  good: { label: "Ready", className: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  improve: { label: "Needs work", className: "bg-amber-50 text-amber-800 ring-amber-200" },
  weak: { label: "Weak", className: "bg-rose-50 text-rose-700 ring-rose-200" },
};

/** How ready the product page is for Google. Hover lists what to fix; the edit screen shows the checklist. */
function GoogleBadge({ health, href, compact = false }) {
  if (!health) return null;
  const look = GOOGLE_LOOK[health.level] || GOOGLE_LOOK.improve;
  const tip = health.issues.length ? health.issues.map((issue) => `• ${issue.text}`).join("\n") : "Description, photos and highlights look good.";
  return (
    <Link
      href={href}
      title={tip}
      data-google={health.level}
      className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 transition hover:brightness-95", look.className)}
    >
      {health.level === "good" ? <CheckCircle2 size={12} aria-hidden="true" /> : <AlertTriangle size={12} aria-hidden="true" />}
      {look.label}
      {!compact && health.issues.length ? <span className="font-medium opacity-80">· {health.issues.length} to fix</span> : null}
    </Link>
  );
}

/** One line for the whole catalogue: how many live product pages Google may skip. */
function GoogleReadiness({ stats, active, onPick }) {
  const weak = stats.seoWeak ?? 0;
  const improve = stats.seoImprove ?? 0;
  const good = stats.seoGood ?? 0;
  const total = weak + improve + good;
  if (!total) return null;
  const part = (n) => `${(n / total) * 100}%`;
  const chip = (key, n, text, className) => (
    <button
      type="button"
      onClick={() => onPick(active === key ? "" : key)}
      aria-pressed={active === key}
      disabled={!n}
      className={cn(
        "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition disabled:cursor-default disabled:opacity-50",
        active === key ? "border-indigo-600 bg-indigo-600 text-white" : className
      )}
    >
      <b className="tabular-nums">{n}</b> {text}
    </button>
  );
  return (
    <Card className="mb-4 p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-sky-100 text-sky-600">
            <Globe size={17} aria-hidden="true" />
          </span>
          Google readiness
        </span>
        <div className="flex flex-wrap gap-1.5 sm:ml-auto">
          {chip("google-weak", weak, "weak · Google may skip", "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100")}
          {chip("google-improve", improve, "almost there", "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100")}
          <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700">
            <b className="tabular-nums">{good}</b> ready
          </span>
        </div>
      </div>
      <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
        <span className="bg-rose-400" style={{ width: part(weak) }} />
        <span className="bg-amber-300" style={{ width: part(improve) }} />
        <span className="bg-emerald-400" style={{ width: part(good) }} />
      </div>
      <p className="mt-2 text-xs leading-5 text-slate-500">
        Google leaves out product pages with short or copied descriptions and no real photos (“Crawled – currently not indexed”). Fix the red ones
        first: a 150+ word description, 3+ real photos and 3 highlights each. Only products on the store are counted.
      </p>
    </Card>
  );
}

export default function AdminProductsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading products…</p>}>
      <AdminProductsPageInner />
    </Suspense>
  );
}

function AdminProductsPageInner() {
  // Dashboard links: ?status=active|draft, ?stock=low|out
  const searchParams = useSearchParams();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(() => (STATUS_VALUES.has(searchParams.get("status")) ? searchParams.get("status") : ""));
  const [stock, setStock] = useState(() => (QUICK_VALUES.includes(searchParams.get("stock")) ? searchParams.get("stock") : ""));
  const [range, setRange] = useState(() => rangeFromSearch(searchParams, ALL_TIME));
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [pricingSummary, setPricingSummary] = useState(null);

  useEffect(() => {
    let alive = true;
    adminFetch("/admin/pricing/summary")
      .then((result) => {
        if (alive) setPricingSummary(result);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  async function load({ nextQ = q, nextStatus = status, nextStock = stock, nextRange = range, nextPage = page, nextLimit = limit } = {}) {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(nextPage),
      limit: String(nextLimit),
    });
    if (nextQ) params.set("q", nextQ);
    if (nextStatus) params.set("status", nextStatus);
    if (nextStock === "sale") params.set("sale", "1");
    else if (nextStock === "google") params.set("seo", "work");
    else if (nextStock === "google-weak") params.set("seo", "weak");
    else if (nextStock === "google-improve") params.set("seo", "improve");
    else if (nextStock) params.set("stock", nextStock);
    applyRange(params, nextRange);
    try {
      setData(await adminFetch(`/admin/products?${params}`));
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, limit]);

  function quickFilter(nextStatus, nextStock) {
    setStatus(nextStatus);
    setStock(nextStock);
    setPage(1);
    load({ nextStatus, nextStock, nextPage: 1 });
  }

  async function setVisibility(row, nextStatus) {
    const hide = nextStatus === "draft";
    const ok = await confirmAction(
      hide
        ? {
            title: "Hide this product from the store?",
            detail: row.title,
            content: "Shoppers will not see it until you show it again.",
            okText: "Hide",
            tone: "warning",
          }
        : { title: "Show this product on the store again?", detail: row.title, okText: "Show", tone: "info" }
    );
    if (!ok) return;
    setBusyId(row.id);
    try {
      await adminMutate(
        `/admin/products/${row.id}`,
        { method: "PATCH", body: JSON.stringify({ status: nextStatus }) },
        ["products", "home", "departments", `product:${row.slug}`]
      );
      notify.success(hide ? "Product hidden" : "Product is live again");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  async function removeProduct(row) {
    const ok = await confirmAction({
      title: "Permanently delete this product?",
      detail: row.title,
      content: "This deletes it from the store and admin. This cannot be undone.",
      okText: "Delete",
    });
    if (!ok) return;
    setBusyId(row.id);
    try {
      await adminMutate(`/admin/products/${row.id}`, { method: "DELETE" }, [
        "products",
        "home",
        "departments",
        `product:${row.slug}`,
      ]);
      notify.success("Product deleted");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  function search(event) {
    event.preventDefault();
    setPage(1);
    load({ nextPage: 1 });
  }

  const columns = [
    {
      key: "title",
      label: "Product",
      render: (row) => {
        const imageUrl = row.images?.[0]?.url || "";
        return (
          <div className="flex w-56 min-w-0 items-center gap-3 xl:w-72 2xl:w-96">
            <Link
              href={`/admin/products/${row.id}`}
              className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
              aria-label={`Edit ${row.title}`}
            >
              {imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={imageUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="grid h-full w-full place-items-center text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  No img
                </span>
              )}
            </Link>
            <div className="min-w-0">
              <Link
                href={`/admin/products/${row.id}`}
                className="block truncate font-semibold text-slate-900 hover:text-indigo-600 hover:underline"
              >
                {row.title}
              </Link>
              <p className="truncate text-xs text-slate-500">{row.slug}</p>
              <Link
                href={`/admin/products/${row.id}/vendors`}
                className={cn(
                  "mt-1.5 inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition",
                  row.vendorCount
                    ? "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                    : "border-dashed border-slate-300 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
                )}
              >
                <Users size={14} aria-hidden="true" />
                {row.vendorCount ? `Vendors (${row.vendorCount})` : "Add vendors"}
              </Link>
            </div>
          </div>
        );
      },
    },
    {
      key: "price",
      label: "Price",
      render: (row) => (
        <div className="grid justify-items-start gap-0.5">
          <span>{formatMoney(row.currentPrice ?? row.price)}</span>
          <ProfitTag profit={row.profit} />
        </div>
      ),
    },
    {
      key: "rating",
      label: "Rating",
      render: (row) =>
        row.ratingCount > 0 ? (
          <div>
            <p className="font-semibold tabular-nums text-slate-900">{Number(row.ratingAvg || 0).toFixed(1)} ★</p>
            <p className="text-[11px] text-slate-500">{row.ratingCount} reviews</p>
          </div>
        ) : (
          <span className="text-xs text-slate-400">No reviews</span>
        ),
    },
    {
      key: "stock",
      label: "Stock",
      render: (row) => (
        <span className={row.stock <= 5 ? "font-semibold text-amber-600" : ""}>{row.stock}</span>
      ),
    },
    {
      key: "status",
      label: "Store",
      render: (row) => <Badge tone={statusTone(row.status)}>{statusLabel(row.status)}</Badge>,
    },
    {
      key: "google",
      label: "Google",
      render: (row) => <GoogleBadge health={row.seoHealth} href={`/admin/products/${row.id}#google`} />,
    },
    {
      key: "actions",
      label: "Actions",
      render: (row) => {
        const busy = busyId === row.id;
        const visible = row.status === "active";
        return (
          <div className="inline-flex flex-wrap items-center gap-1.5">
            <ActionBtn href={`/admin/products/${row.id}`} tone="indigo" title="Edit product">
              <Pencil size={13} strokeWidth={2.25} aria-hidden="true" />
              Edit
            </ActionBtn>
            {visible ? (
              <ActionBtn
                tone="amber"
                disabled={busy}
                title="Hide from store"
                onClick={() => setVisibility(row, "draft")}
              >
                <EyeOff size={13} strokeWidth={2.25} aria-hidden="true" />
                Hide
              </ActionBtn>
            ) : (
              <ActionBtn
                tone="emerald"
                disabled={busy}
                title="Show on store"
                onClick={() => setVisibility(row, "active")}
              >
                <Eye size={13} strokeWidth={2.25} aria-hidden="true" />
                Show
              </ActionBtn>
            )}
            <ActionBtn
              tone="rose"
              disabled={busy}
              title="Remove permanently"
              onClick={() => removeProduct(row)}
            >
              <Trash2 size={13} strokeWidth={2.25} aria-hidden="true" />
              Remove
            </ActionBtn>
          </div>
        );
      },
    },
  ];

  /** Phone version of a row: photo, price and stock at a glance, then big buttons. */
  function renderCard(row) {
    const busy = busyId === row.id;
    const visible = row.status === "active";
    const imageUrl = row.images?.[0]?.url || "";
    return (
      <>
        <Link href={`/admin/products/${row.id}`} className="flex items-start gap-3">
          <span className="h-[4.5rem] w-[4.5rem] shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
            ) : (
              <span className="grid h-full w-full place-items-center text-[11px] font-semibold text-slate-400">No image</span>
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-start justify-between gap-2">
              <span className="line-clamp-2 min-w-0 break-words text-sm font-semibold leading-snug text-slate-900">
                {row.title}
              </span>
              <span className="shrink-0">
                <Badge tone={statusTone(row.status)}>{statusLabel(row.status)}</Badge>
              </span>
            </span>
            <span className="mt-1 flex flex-wrap items-center gap-2">
              <span className="text-base font-semibold tabular-nums text-slate-900">
                {formatMoney(row.currentPrice ?? row.price)}
              </span>
              <ProfitTag profit={row.profit} />
            </span>
            <span className="flex flex-wrap gap-x-3 text-xs text-slate-500">
              <span className={row.stock <= 5 ? "font-semibold text-amber-700" : undefined}>
                {row.stock > 0 ? `${row.stock} in stock` : "Out of stock"}
              </span>
              {row.ratingCount > 0 ? (
                <span>
                  {Number(row.ratingAvg || 0).toFixed(1)} ★ ({row.ratingCount})
                </span>
              ) : null}
            </span>
          </span>
        </Link>
        {row.seoHealth ? (
          <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
            <span>Google:</span>
            <GoogleBadge health={row.seoHealth} href={`/admin/products/${row.id}#google`} />
          </div>
        ) : null}
        <div className="mt-3 grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto_auto] gap-2">
          <ActionBtn href={`/admin/products/${row.id}/vendors`} title="Vendors">
            <Users size={15} aria-hidden="true" />
            {row.vendorCount ? `Vendors (${row.vendorCount})` : "Vendors"}
          </ActionBtn>
          <ActionBtn href={`/admin/products/${row.id}`} tone="indigo" title="Edit product">
            <Pencil size={15} aria-hidden="true" />
            Edit
          </ActionBtn>
          <ActionBtn
            tone={visible ? "amber" : "emerald"}
            disabled={busy}
            title={visible ? "Hide from store" : "Show on store"}
            label={`${visible ? "Hide" : "Show"} ${row.title}`}
            onClick={() => setVisibility(row, visible ? "draft" : "active")}
          >
            {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </ActionBtn>
          <ActionBtn
            tone="rose"
            disabled={busy}
            title="Remove permanently"
            label={`Remove ${row.title}`}
            onClick={() => removeProduct(row)}
          >
            <Trash2 size={18} aria-hidden="true" />
          </ActionBtn>
        </div>
      </>
    );
  }

  const catalog = data?.stats || {};

  return (
    <div>
      <PageHeader
        title="Products"
        description="Hide keeps the product in admin. Remove deletes it from the store forever."
        actions={
          <>
          <DateRangeFilter
            value={range}
            label="Added"
            onChange={(next) => {
              setRange(next);
              setPage(1);
              load({ nextRange: next, nextPage: 1 });
            }}
            className="min-w-0 flex-1 min-[420px]:w-52 min-[420px]:flex-none"
          />
          <Link
            href="/admin/products/new"
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg bg-indigo-600 lg:h-10 px-3 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            <Plus size={16} aria-hidden="true" />
            Add product
          </Link>
          </>
        }
      />

      {pricingSummary?.belowTarget > 0 ? (
        <Link
          href="/admin/pricing"
          className="mb-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 hover:bg-amber-100"
        >
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            {pricingSummary.settingsChangedBelowTarget > 0 ? (
              <>
                <span className="font-semibold">Cost settings changed.</span>{" "}
                {pricingSummary.belowTarget === 1
                  ? "1 product is now below its profit target."
                  : `${pricingSummary.belowTarget} products are now below their profit target.`}
              </>
            ) : (
              <span className="font-semibold">
                {pricingSummary.belowTarget === 1
                  ? "1 product is below its profit target."
                  : `${pricingSummary.belowTarget} products are below their profit target.`}
              </span>
            )}
            {pricingSummary.losing ? ` ${pricingSummary.losing} losing money.` : ""} Look for the amber and red tags.
          </span>
        </Link>
      ) : null}

      {/* Catalogue at a glance: each card filters the list below (tap again to clear). */}
      <div className="mb-4 grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        <StatCard
          icon={Package}
          label="On the store"
          value={catalog.live ?? "…"}
          hint={`${catalog.drafts ?? 0} hidden · ${catalog.archived ?? 0} archived`}
          tone="indigo"
          active={status === "active" && !stock}
          onClick={() => quickFilter(status === "active" && !stock ? "" : "active", "")}
        />
        <StatCard
          icon={TrendingDown}
          label="Low stock"
          value={catalog.lowStock ?? "…"}
          hint="5 or fewer left — restock soon"
          tone="amber"
          active={stock === "low"}
          onClick={() => quickFilter("", stock === "low" ? "" : "low")}
        />
        <StatCard
          icon={PackageOpen}
          label="Out of stock"
          value={catalog.outOfStock ?? "…"}
          hint="Live but can't be bought"
          tone="rose"
          active={stock === "out"}
          onClick={() => quickFilter("", stock === "out" ? "" : "out")}
        />
        <StatCard
          icon={Tag}
          label="On sale"
          value={catalog.onSale ?? "…"}
          hint="Sale price below normal price"
          tone="emerald"
          active={stock === "sale"}
          onClick={() => quickFilter("", stock === "sale" ? "" : "sale")}
        />
      </div>

      <GoogleReadiness stats={catalog} active={stock.startsWith("google") ? stock : ""} onPick={(next) => quickFilter("", next)} />

      <Card className="mb-4 overflow-hidden">
        <form onSubmit={search} className="grid grid-cols-1 gap-3 p-3 sm:p-4">
          <div className="flex items-center gap-2 lg:gap-3">
            <div className="relative min-w-0 flex-1">
              <Search
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <AdminInput
                className="h-11 rounded-xl border-slate-200 bg-slate-50/80 pl-10 pr-3 shadow-none focus:bg-white"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                type="search"
                enterKeyHint="search"
                placeholder="Search title or brand…"
                aria-label="Search products"
              />
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {/* Phones use the quick filter buttons below instead. */}
              <AdminSelect
                className="hidden h-11 w-52 shrink-0 lg:block [&_select]:h-11 [&_select]:rounded-xl"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setStock("");
                  setPage(1);
                  load({ nextStatus: e.target.value, nextStock: "", nextPage: 1 });
                }}
              >
                <option value="">All products</option>
                <option value="active">Visible on store</option>
                <option value="draft">Hidden from store</option>
                <option value="archived">Archived</option>
              </AdminSelect>

              <AdminButton type="submit" className="h-11 shrink-0 rounded-xl px-4 lg:px-5">
                Search
              </AdminButton>
            </div>
          </div>

          <div className="grid grid-cols-4 items-center gap-1.5 border-slate-100 lg:flex lg:flex-wrap lg:border-t lg:pt-3">
            <span className="mr-1 hidden text-[11px] font-semibold uppercase tracking-wide text-slate-400 lg:inline">
              Quick filter
            </span>
            {[
              { value: "", label: "All" },
              { value: "active", label: "Visible" },
              { value: "draft", label: "Hidden" },
              { value: "archived", label: "Archived" },
              { stock: "low", label: "Low stock" },
              { stock: "out", label: "Out of stock" },
              { stock: "sale", label: "On sale" },
              { stock: "google", label: "Google fix" },
            ].map((chip) => {
              const active = chip.stock ? stock === chip.stock : !stock && status === chip.value;
              return (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => {
                    // Low / out of stock count only products on the store, like the dashboard.
                    const nextStatus = chip.stock ? "" : chip.value;
                    const nextStock = chip.stock || "";
                    setStatus(nextStatus);
                    setStock(nextStock);
                    setPage(1);
                    load({ nextStatus, nextStock, nextPage: 1 });
                  }}
                  className={cn(
                    "inline-flex h-11 cursor-pointer items-center justify-center rounded-full border px-1 text-xs font-semibold transition lg:h-8 lg:px-3",
                    active
                      ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                      : "border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                  )}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </form>
      </Card>

      {error ? <p className="mb-3 text-sm text-rose-600">{error}</p> : null}

      <Card>
        {loading && !data ? <p className="px-4 py-8 text-center text-sm text-slate-500">Loading…</p> : null}
        {data ? (
          <>
            <DataTable columns={columns} rows={data.items} renderCard={renderCard} empty="No products found." />
            <Pagination
              page={data.page}
              pages={data.pages}
              total={data.total}
              limit={limit}
              onPageChange={setPage}
              onLimitChange={(next) => {
                setLimit(next);
                setPage(1);
              }}
            />
          </>
        ) : null}
      </Card>
    </div>
  );
}
