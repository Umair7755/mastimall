"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  BadgeCheck,
  Banknote,
  CheckCircle2,
  Inbox,
  Package,
  PackageCheck,
  RotateCcw,
  Truck,
  Wallet,
  X,
  XCircle,
} from "@/components/icons";
import {
  AdminSelect,
  Card,
  FilterBar,
  PageHeader,
  Pagination,
  StatCard,
} from "@/components/admin/ui";
import { adminFetch, formatMoney } from "@/lib/admin";
import { ALL_TIME, DateRangeFilter, applyRange, pkToday, rangeFromSearch, rangeLabel } from "@/components/admin/DateRangeFilter";
import { OrderPanel } from "@/components/admin/orders/OrderPanel";
import { OrdersTable } from "@/components/admin/orders/OrdersTable";
import { STATUSES, statusLabel } from "@/components/admin/orders/format";
import { refreshAdminBadges } from "@/lib/adminEvents";
import { cn } from "@/lib/cn";

const STATUS_ICONS = {
  "": Package,
  new: Inbox,
  confirmed: CheckCircle2,
  packed: PackageCheck,
  shipped: Truck,
  delivered: BadgeCheck,
  cancelled: XCircle,
  returned: RotateCcw,
};
const STATUS_TINT = {
  new: "text-amber-500",
  confirmed: "text-sky-500",
  packed: "text-indigo-500",
  shipped: "text-sky-500",
  delivered: "text-emerald-500",
  cancelled: "text-rose-500",
  returned: "text-rose-500",
};
const ADVANCE_FILTERS = [
  { value: "", label: "All plans" },
  { value: "none", label: "COD only" },
  { value: "25", label: "Advance 25%" },
  { value: "50", label: "Advance 50%" },
  { value: "100", label: "Advance 100%" },
  { value: "any", label: "Any advance" },
];

const STATUS_VALUES = new Set(STATUSES);
const PLAN_VALUES = new Set(["none", "25", "50", "100", "any"]);

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading orders…</p>}>
      <OrdersForAddress />
    </Suspense>
  );
}

/** Sidebar shortcuts (New, Today, Advance pending) change only the address: start fresh with those filters. */
function OrdersForAddress() {
  const searchParams = useSearchParams();
  return <AdminOrdersPageInner key={searchParams.toString()} />;
}

function AdminOrdersPageInner() {
  // Links from the dashboard: ?status=new, ?range=today, ?from=…&to=…, ?q=MM-1234, ?advanceStatus=pending
  const searchParams = useSearchParams();
  const [q, setQ] = useState(() => searchParams.get("q") || "");
  const [status, setStatus] = useState(() => (STATUS_VALUES.has(searchParams.get("status")) ? searchParams.get("status") : ""));
  const [advancePlan, setAdvancePlan] = useState(() =>
    PLAN_VALUES.has(searchParams.get("advancePlan")) ? searchParams.get("advancePlan") : ""
  );
  const [advanceStatus, setAdvanceStatus] = useState(() => (searchParams.get("advanceStatus") === "pending" ? "pending" : ""));
  const [range, setRange] = useState(() => rangeFromSearch(searchParams, ALL_TIME));
  const [courierFilter, setCourierFilter] = useState("");
  const [couriers, setCouriers] = useState([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [snapshot, setSnapshot] = useState(null);

  async function load({
    nextQ = q,
    nextStatus = status,
    nextAdvance = advancePlan,
    nextCourier = courierFilter,
    nextAdvanceStatus = advanceStatus,
    nextRange = range,
    nextPage = page,
    nextLimit = limit,
  } = {}) {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(nextPage),
      limit: String(nextLimit),
      _t: String(Date.now()),
    });
    if (nextQ) params.set("q", nextQ);
    if (nextStatus) params.set("status", nextStatus);
    if (nextAdvance) params.set("advancePlan", nextAdvance);
    if (nextCourier) params.set("courier", nextCourier);
    if (nextAdvanceStatus) params.set("advanceStatus", nextAdvanceStatus);
    applyRange(params, nextRange);
    try {
      setData(await adminFetch(`/admin/orders?${params}`));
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

  // Courier list (Admin → Money → Settings).
  useEffect(() => {
    adminFetch("/admin/money/settings")
      .then((res) => setCouriers(res.settings?.couriers || []))
      .catch(() => setCouriers([{ name: "TCS" }, { name: "PostEx" }, { name: "Own rider" }]));
  }, []);

  /** One change to one order (status, advance or paid), then fresh numbers and list. */
  async function patchOrder(order, body) {
    setBusyId(order.id);
    try {
      const res = await adminFetch(`/admin/orders/${order.id}`, { method: "PATCH", body: JSON.stringify(body) });
      if (res?.order) setSnapshot((prev) => (prev?.id === res.order.id ? res.order : prev));
      refreshAdminBadges();
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  const actions = {
    status: (order, nextStatus) => patchOrder(order, { status: nextStatus }),
    advance: (order, nextAdvanceStatus) => patchOrder(order, { advanceStatus: nextAdvanceStatus }),
    paid: (order) => patchOrder(order, { paymentStatus: "paid" }),
    // Also refresh the open order's own copy: the change may have moved it out of the current filter.
    reload: async () => {
      await load();
      if (!snapshot) return;
      const fresh = await adminFetch(`/admin/orders?limit=50&q=${encodeURIComponent(snapshot.orderNumber)}`).catch(() => null);
      const own = fresh?.items?.find((item) => item.id === snapshot.id);
      if (own) setSnapshot((prev) => (prev?.id === own.id ? own : prev));
    },
  };

  // The open order is read from the list, so it shows each change as soon as the list reloads. If a change
  // moves it out of the current filter (say "New" → "Confirmed"), the panel keeps the saved copy.
  const selected = selectedId ? (data?.items || []).find((order) => order.id === selectedId) || snapshot : null;
  const openOrder = useCallback((order) => {
    setSnapshot(order);
    setSelectedId(order.id);
  }, []);
  const closePanel = useCallback(() => setSelectedId(""), []);

  function search(event) {
    event.preventDefault();
    setPage(1);
    load({ nextPage: 1 });
  }

  function filterByStatus(nextStatus) {
    setStatus(nextStatus);
    setPage(1);
    load({ nextStatus, nextPage: 1 });
  }

  function filterByAdvance(nextAdvance) {
    setAdvancePlan(nextAdvance);
    setPage(1);
    load({ nextAdvance, nextPage: 1 });
  }

  /** A card is a quick filter: tap again to switch it off. */
  function toggleStatus(nextStatus) {
    filterByStatus(status === nextStatus ? "" : nextStatus);
  }

  function toggleAdvance(nextAdvance) {
    filterByAdvance(advancePlan === nextAdvance ? "" : nextAdvance);
  }

  function toggleAdvancePending() {
    const next = advanceStatus === "pending" ? "" : "pending";
    setAdvanceStatus(next);
    setPage(1);
    load({ nextAdvanceStatus: next, nextPage: 1 });
  }

  function changeRange(nextRange) {
    setRange(nextRange);
    setPage(1);
    load({ nextRange, nextPage: 1 });
  }

  function showToday() {
    const today = pkToday();
    changeRange(range.preset === "today" ? ALL_TIME : { preset: "today", from: today, to: today });
  }

  function clearAll() {
    setQ("");
    setStatus("");
    setAdvancePlan("");
    setAdvanceStatus("");
    setCourierFilter("");
    setRange(ALL_TIME);
    setPage(1);
    load({ nextQ: "", nextStatus: "", nextAdvance: "", nextAdvanceStatus: "", nextCourier: "", nextRange: ALL_TIME, nextPage: 1 });
  }

  const stats = data?.stats || {};
  const dated = Boolean(range.from);
  const period = rangeLabel(range);
  const filtered = Boolean(q || status || advancePlan || advanceStatus || courierFilter || dated);

  return (
    <div>
      <PageHeader
        title="Orders"
        description={
          dated
            ? `Showing orders placed: ${period} (Pakistan time). The cards count the same dates.`
            : "Track fulfillment, advance payments, and receipts. Click an order to see everything about it."
        }
        actions={<DateRangeFilter value={range} onChange={changeRange} className="w-full min-[420px]:w-60" />}
      />

      {/* Four numbers that matter, then one strip to filter by status, then advance payments in one line. */}
      <div className="mb-3 grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        <StatCard
          icon={Package}
          label={dated ? `Orders · ${period}` : "All orders"}
          value={stats.all ?? 0}
          hint={`${stats.today ?? 0} placed today`}
          tone="indigo"
          active={!status && !advancePlan && !advanceStatus}
          onClick={() => {
            setAdvanceStatus("");
            setAdvancePlan("");
            setStatus("");
            setPage(1);
            load({ nextStatus: "", nextAdvance: "", nextAdvanceStatus: "", nextPage: 1 });
          }}
        />
        <StatCard
          icon={Inbox}
          label="New"
          value={stats.new ?? 0}
          hint="Waiting for confirmation"
          tone="amber"
          active={status === "new"}
          onClick={() => toggleStatus("new")}
        />
        <StatCard
          icon={Truck}
          label="In progress"
          value={stats.inProgress ?? 0}
          hint={`${stats.packed ?? 0} packed · ${stats.shipped ?? 0} with courier`}
          tone="sky"
          active={status === "shipped"}
          onClick={() => toggleStatus("shipped")}
          title="Show orders with the courier"
        />
        <StatCard
          icon={Banknote}
          label="Today sales"
          value={formatMoney(stats.todaySales ?? 0)}
          hint={`${stats.today ?? 0} orders today · excludes cancelled`}
          tone="emerald"
          active={range.preset === "today"}
          onClick={showToday}
          title="Show today's orders"
        />
      </div>

      <Card className="mb-3 p-1.5">
        <div role="tablist" aria-label="Filter by status" className="flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {[{ key: "", label: "All", count: stats.all ?? 0 }, ...STATUSES.map((key) => ({ key, label: statusLabel(key), count: stats.byStatus?.[key] ?? stats[key] ?? 0 }))].map((item) => {
            const on = status === item.key;
            const Icon = STATUS_ICONS[item.key] || Package;
            return (
              <button
                key={item.key || "all"}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => filterByStatus(item.key)}
                className={cn(
                  "inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition",
                  on ? "bg-indigo-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
                )}
              >
                <Icon size={16} aria-hidden="true" className={on ? "text-white" : STATUS_TINT[item.key] || "text-indigo-500"} />
                {item.label}
                <span
                  className={cn(
                    "min-w-6 rounded-full px-1.5 py-0.5 text-center text-[11px] font-bold tabular-nums",
                    on ? "bg-white/20 text-white" : item.count ? "bg-slate-100 text-slate-700" : "bg-slate-50 text-slate-400"
                  )}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5">
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-100 text-emerald-600">
            <Wallet size={17} aria-hidden="true" />
          </span>
          Advance payments
        </span>
        <span className="text-sm text-slate-500">
          Collected <b className="tabular-nums text-emerald-700">{formatMoney(stats.advanceCollected ?? 0)}</b>
          <span className="mx-1.5 text-slate-300">·</span>
          Discounts <b className="tabular-nums text-slate-800">{formatMoney(stats.discountGiven ?? 0)}</b>
        </span>
        <div className="flex flex-wrap gap-1.5 sm:ml-auto">
          {[
            { key: "pending", label: "Receipts to verify", count: stats.advancePending ?? 0, on: advanceStatus === "pending", onClick: toggleAdvancePending, warn: true },
            { key: "25", label: "25% plan", count: stats.byAdvance?.["25"] ?? 0, on: advancePlan === "25", onClick: () => toggleAdvance("25") },
            { key: "50", label: "50% plan", count: stats.byAdvance?.["50"] ?? 0, on: advancePlan === "50", onClick: () => toggleAdvance("50") },
            { key: "100", label: "100% plan", count: stats.byAdvance?.["100"] ?? 0, on: advancePlan === "100", onClick: () => toggleAdvance("100") },
          ].map((chip) => (
            <button
              key={chip.key}
              type="button"
              aria-pressed={chip.on}
              onClick={chip.onClick}
              className={cn(
                "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition",
                chip.on
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : chip.warn && chip.count
                    ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              )}
            >
              {chip.label}
              <span className={cn("tabular-nums", chip.on ? "text-white/80" : "text-slate-400")}>{chip.count}</span>
            </button>
          ))}
        </div>
      </Card>

      <Card className="mb-4 p-3">
        <FilterBar value={q} onChange={setQ} onSubmit={search} placeholder="Search order #, phone, city, tracking…">
          <AdminSelect className="lg:w-44" value={status} onChange={(e) => filterByStatus(e.target.value)} aria-label="Order status">
            <option value="">All statuses</option>
            {STATUSES.map((item) => (
              <option key={item} value={item}>
                {statusLabel(item)}
              </option>
            ))}
          </AdminSelect>
          <AdminSelect
            className="lg:w-40"
            value={courierFilter}
            onChange={(e) => {
              setCourierFilter(e.target.value);
              setPage(1);
              load({ nextCourier: e.target.value, nextPage: 1 });
            }}
            aria-label="Courier"
          >
            <option value="">All couriers</option>
            {couriers.map((item) => (
              <option key={item.name} value={item.name}>
                {item.name}
              </option>
            ))}
          </AdminSelect>
          <AdminSelect className="lg:w-48" value={advancePlan} onChange={(e) => filterByAdvance(e.target.value)} aria-label="Advance plan">
            {ADVANCE_FILTERS.map((item) => (
              <option key={item.value || "all"} value={item.value}>
                {item.label}
              </option>
            ))}
          </AdminSelect>
        </FilterBar>
      </Card>

      {filtered && data ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-indigo-50/70 px-3 py-2 text-sm text-indigo-900">
          <span>
            <b className="tabular-nums">{data.total}</b> order{data.total === 1 ? "" : "s"}
            {dated ? <> · {period}</> : null}
            {status ? <> · {statusLabel(status)}</> : null}
            {advanceStatus ? <> · advance pending</> : null}
            {advancePlan ? <> · {ADVANCE_FILTERS.find((item) => item.value === advancePlan)?.label}</> : null}
            {courierFilter ? <> · {courierFilter}</> : null}
            {q ? <> · “{q}”</> : null}
          </span>
          <button type="button" onClick={clearAll} className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg px-2 font-semibold text-indigo-700 hover:bg-indigo-100">
            <X size={14} aria-hidden="true" /> Clear filters
          </button>
        </div>
      ) : null}

      {error ? <p className="mb-3 text-sm text-rose-600">{error}</p> : null}

      <div data-list-top className="scroll-mt-16">
        {loading && !data ? <p className="text-sm text-slate-500">Loading…</p> : null}
        {data?.items?.length ? (
          <OrdersTable orders={data.items} actions={actions} busyId={busyId} selectedId={selectedId} onOpen={openOrder} />
        ) : null}
        {data && !data.items.length ? (
          <Card className="p-6 text-center text-sm text-slate-500">
            No orders {dated ? `for ${period.toLowerCase()}` : "found"}.
            {filtered ? (
              <button type="button" onClick={clearAll} className="ml-1 cursor-pointer font-semibold text-indigo-600 hover:underline">
                Clear filters
              </button>
            ) : null}
          </Card>
        ) : null}
      </div>

      <OrderPanel
        order={selected}
        open={Boolean(selected)}
        onClose={closePanel}
        couriers={couriers}
        actions={actions}
        busy={Boolean(selected) && busyId === selected?.id}
      />

      {data ? (
        <Card className="mt-4">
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
        </Card>
      ) : null}
    </div>
  );
}
