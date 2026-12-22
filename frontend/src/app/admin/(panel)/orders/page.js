"use client";

import { useEffect, useState } from "react";
import { ChevronDown, MessageCircle, Phone } from "lucide-react";
import {
  AdminButton,
  AdminSelect,
  Badge,
  Card,
  FilterBar,
  PageHeader,
  Pagination,
  StatCard,
} from "@/components/admin/ui";
import { adminFetch, formatMoney } from "@/lib/admin";
import { OrderCourier } from "@/components/admin/OrderCourier";
import { refreshAdminBadges } from "@/lib/adminEvents";
import { cn } from "@/lib/cn";
import { whatsappChatUrl } from "@/lib/phone";

const STATUSES = ["new", "confirmed", "packed", "shipped", "delivered", "cancelled", "returned"];
const ADVANCE_FILTERS = [
  { value: "", label: "All plans" },
  { value: "none", label: "COD only" },
  { value: "25", label: "Advance 25%" },
  { value: "50", label: "Advance 50%" },
  { value: "100", label: "Advance 100%" },
];

function tone(status) {
  if (status === "delivered") return "green";
  if (status === "cancelled" || status === "returned") return "rose";
  if (status === "shipped" || status === "packed") return "indigo";
  if (status === "confirmed") return "amber";
  return "slate";
}

function paymentLabel(method) {
  if (method === "jazzcash") return "JazzCash";
  if (method === "easypaisa") return "EasyPaisa";
  if (method === "cod") return "Cash on delivery";
  if (method === "bank") return "Bank transfer";
  return method || "—";
}

function paymentTone(method) {
  if (method === "jazzcash") return "rose";
  if (method === "easypaisa") return "green";
  return "slate";
}

function statusLabel(status) {
  if (status === "new") return "New";
  if (status === "confirmed") return "Confirmed";
  if (status === "packed") return "Packed";
  if (status === "shipped") return "Shipped";
  if (status === "delivered") return "Delivered";
  if (status === "cancelled") return "Cancelled";
  if (status === "returned") return "Returned";
  return status;
}

function advanceLabel(plan) {
  if (!plan || plan === "none") return "COD";
  return `Advance ${plan}%`;
}

function advanceTone(plan) {
  if (plan === "100") return "emerald";
  if (plan === "50") return "indigo";
  if (plan === "25") return "amber";
  return "slate";
}

function advanceStatusLabel(status) {
  if (status === "verified") return "Advance verified";
  if (status === "rejected") return "Advance rejected";
  if (status === "pending") return "Advance pending";
  return "";
}

export default function AdminOrdersPage() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [advancePlan, setAdvancePlan] = useState("");
  const [courierFilter, setCourierFilter] = useState("");
  const [couriers, setCouriers] = useState([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [showStats, setShowStats] = useState(false);

  async function load({
    nextQ = q,
    nextStatus = status,
    nextAdvance = advancePlan,
    nextCourier = courierFilter,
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

  async function updateStatus(id, nextStatus) {
    await adminFetch(`/admin/orders/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: nextStatus }),
    });
    refreshAdminBadges();
    load();
  }

  async function updateAdvance(id, nextAdvanceStatus) {
    await adminFetch(`/admin/orders/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ advanceStatus: nextAdvanceStatus }),
    });
    refreshAdminBadges();
    load();
  }

  async function updatePayment(id, nextPaymentStatus) {
    await adminFetch(`/admin/orders/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ paymentStatus: nextPaymentStatus }),
    });
    refreshAdminBadges();
    load();
  }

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

  const stats = data?.stats || {};

  return (
    <div>
      <PageHeader title="Orders" description="Track fulfillment, advance payments, and receipts." />

      <div className="mb-2 grid grid-cols-2 gap-2 sm:mb-4 sm:gap-3 xl:grid-cols-4">
        <button type="button" className="cursor-pointer text-left" onClick={() => filterByStatus("")}>
          <StatCard
            label="All orders"
            value={stats.all ?? 0}
            hint={`${stats.today ?? 0} placed today`}
            tone={!status ? "indigo" : "slate"}
          />
        </button>
        <button type="button" className="cursor-pointer text-left" onClick={() => filterByStatus("new")}>
          <StatCard
            label="New"
            value={stats.new ?? 0}
            hint="Waiting for confirmation"
            tone={status === "new" ? "amber" : "slate"}
          />
        </button>
        <StatCard
          label="Advance pending"
          value={stats.advancePending ?? 0}
          hint="Receipts to verify"
          tone="amber"
        />
        <StatCard
          label="Today sales"
          value={formatMoney(stats.todaySales ?? 0)}
          hint="Excludes cancelled"
          tone="emerald"
        />
      </div>

      {/* On a phone the orders matter most, so the remaining numbers stay folded away. */}
      <button
        type="button"
        onClick={() => setShowStats((open) => !open)}
        aria-expanded={showStats}
        className="mb-2 flex min-h-11 w-full items-center justify-center gap-1.5 text-sm font-semibold text-indigo-600 lg:hidden"
      >
        {showStats ? "Fewer stats" : "More stats"}
        <ChevronDown size={16} aria-hidden="true" className={cn("transition", showStats && "rotate-180")} />
      </button>

      <div className={cn(!showStats && "hidden lg:block")}>
      <div className="mb-2 grid grid-cols-2 gap-2 sm:mb-4 sm:gap-3 xl:grid-cols-4">
        <StatCard
          label="Advance collected"
          value={formatMoney(stats.advanceCollected ?? 0)}
          hint="From 25/50/100% plans"
          tone="emerald"
        />
        <StatCard
          label="Discounts given"
          value={formatMoney(stats.discountGiven ?? 0)}
          hint="Product discounts only"
          tone="indigo"
        />
        <button type="button" className="cursor-pointer text-left" onClick={() => filterByAdvance("25")}>
          <StatCard label="Plan 25%" value={stats.byAdvance?.["25"] ?? 0} hint="5% off" tone={advancePlan === "25" ? "amber" : "slate"} />
        </button>
        <button type="button" className="cursor-pointer text-left" onClick={() => filterByAdvance("100")}>
          <StatCard label="Plan 100%" value={stats.byAdvance?.["100"] ?? 0} hint="15% off" tone={advancePlan === "100" ? "emerald" : "slate"} />
        </button>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-5">
        {[
          { key: "packed", tone: "indigo", hint: "Being prepared" },
          { key: "shipped", tone: "indigo", hint: "With courier" },
          { key: "delivered", tone: "emerald", hint: "Completed" },
          { key: "cancelled", tone: "rose", hint: "Not fulfilled" },
          { key: "returned", tone: "rose", hint: "Sent back" },
        ].map((item) => (
          <button key={item.key} type="button" className="cursor-pointer text-left" onClick={() => filterByStatus(item.key)}>
            <StatCard
              label={statusLabel(item.key)}
              value={stats[item.key] ?? 0}
              hint={item.hint}
              tone={status === item.key ? item.tone : "slate"}
            />
          </button>
        ))}
      </div>
      </div>

      <Card className="mb-4 p-3">
        <FilterBar value={q} onChange={setQ} onSubmit={search} placeholder="Search order #, phone, city…">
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

      {error ? <p className="mb-3 text-sm text-rose-600">{error}</p> : null}

      <div data-list-top className="grid scroll-mt-16 grid-cols-1 gap-3">
        {loading && !data ? <p className="text-sm text-slate-500">Loading…</p> : null}
        {(data?.items || []).map((order) => {
          const plan = order.payment?.advancePlan || "none";
          const hasAdvance = plan !== "none";
          return (
            <Card key={order.id} className="p-3 sm:p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 break-words">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-base font-semibold text-slate-900">{order.orderNumber}</p>
                    <Badge tone={tone(order.status)}>{statusLabel(order.status)}</Badge>
                    <Badge tone={advanceTone(plan)}>{advanceLabel(plan)}</Badge>
                    {order.source === "app" ? <Badge tone="indigo">📱 App</Badge> : null}
                    {hasAdvance && order.payment?.advanceStatus ? (
                      <Badge tone={order.payment.advanceStatus === "verified" ? "green" : order.payment.advanceStatus === "rejected" ? "rose" : "amber"}>
                        {advanceStatusLabel(order.payment.advanceStatus)}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-1 text-sm text-slate-500">
                    {order.customer?.name} · {order.customer?.phone} · {order.customer?.city}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">{order.customer?.address}</p>
                  {(order.customer?.whatsapp || order.customer?.email) && (
                    <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-600">
                      {order.customer?.whatsapp ? (
                        <span>
                          WhatsApp{" "}
                          <a
                            href={whatsappChatUrl(order.customer.whatsapp) || undefined}
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold text-emerald-700 hover:underline"
                          >
                            {order.customer.whatsapp}
                          </a>
                        </span>
                      ) : null}
                      {order.customer?.email ? (
                        <span>
                          Email{" "}
                          <a
                            href={`mailto:${order.customer.email}`}
                            className="font-semibold text-indigo-600 hover:underline"
                          >
                            {order.customer.email}
                          </a>
                        </span>
                      ) : null}
                    </p>
                  )}
                </div>
                {/* Phone: shaded strip with the total on the left. Wider: right-aligned column. */}
                <div className="rounded-lg bg-slate-50 p-3 sm:shrink-0 sm:bg-transparent sm:p-0 sm:text-right">
                  <p className="text-lg font-semibold tabular-nums sm:text-base">{formatMoney(order.total)}</p>
                  {hasAdvance ? (
                    <div className="mt-1 space-y-0.5 text-xs text-slate-600">
                      <p>
                        Discount −{formatMoney(order.payment?.discountAmount || 0)} (
                        {order.payment?.loyaltyAmount > 0 ? "welcome-back 10%" : `${order.payment?.discountPercent || 0}%`})
                      </p>
                      <p className="font-semibold text-emerald-700">
                        Advance {formatMoney(order.payment?.advanceAmount || 0)}
                      </p>
                      <p>Balance {formatMoney(order.payment?.balanceAmount || 0)}</p>
                    </div>
                  ) : null}
                  {!hasAdvance && order.payment?.loyaltyAmount > 0 ? (
                    <p className="mt-1 text-xs font-semibold text-emerald-700">
                      Welcome-back 10% −{formatMoney(order.payment.loyaltyAmount)}
                    </p>
                  ) : null}
                  {order.payment?.creditsUsed > 0 ? (
                    <p className="mt-1 text-xs font-semibold text-amber-700">
                      Game credits −{formatMoney(order.payment.creditsUsed)}
                      {order.payment.creditsRefunded ? " (returned)" : ""}
                    </p>
                  ) : null}
                  <div className="mt-1 flex sm:justify-end">
                    <Badge tone={paymentTone(order.payment?.method)}>{paymentLabel(order.payment?.method)}</Badge>
                  </div>
                  <p className="mt-1 text-xs uppercase tracking-wide text-slate-500">
                    {order.payment?.status || "pending"}
                  </p>
                </div>
              </div>
              {order.customer?.phone ? (
                <div className="mt-3 grid auto-cols-fr grid-flow-col gap-2 lg:hidden">
                  <a
                    href={`tel:${order.customer.phone.replace(/[^\d+]/g, "")}`}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 text-sm font-semibold text-indigo-700"
                  >
                    <Phone size={16} aria-hidden="true" />
                    Call
                  </a>
                  {whatsappChatUrl(order.customer.whatsapp || order.customer.phone) ? (
                    <a
                      href={whatsappChatUrl(order.customer.whatsapp || order.customer.phone)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 text-sm font-semibold text-emerald-700"
                    >
                      <MessageCircle size={16} aria-hidden="true" />
                      WhatsApp
                    </a>
                  ) : null}
                </div>
              ) : null}
              <ul className="mt-3 grid grid-cols-1 gap-1 border-t border-slate-100 pt-3 text-sm text-slate-600">
                {(order.items || []).map((item, index) => (
                  <li key={`${order.id}-${index}`} className="break-words">
                    {item.qty} × {item.title}
                  </li>
                ))}
              </ul>
              {order.payment?.receipt?.url ? (
                <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {hasAdvance ? "Advance payment receipt" : "Payment receipt"}
                    </p>
                    <a
                      href={order.payment.receipt.url}
                      target="_blank"
                      rel="noreferrer"
                      className="-my-2 inline-flex min-h-11 shrink-0 items-center text-xs font-semibold text-indigo-600 hover:underline lg:my-0 lg:min-h-0"
                    >
                      Open full size
                    </a>
                  </div>
                  <a href={order.payment.receipt.url} target="_blank" rel="noreferrer" className="block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={order.payment.receipt.url}
                      alt={`Receipt for ${order.orderNumber}`}
                      className="max-h-56 w-full bg-white object-contain"
                    />
                  </a>
                </div>
              ) : (
                <p className="mt-3 text-xs text-slate-400">
                  {hasAdvance ? "Advance receipt missing." : "No payment receipt attached."}
                </p>
              )}
              <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                <AdminSelect
                  className="col-span-2 sm:w-52"
                  aria-label={`Status of ${order.orderNumber}`}
                  value={order.status}
                  onChange={(e) => updateStatus(order.id, e.target.value)}
                >
                  {STATUSES.map((item) => (
                    <option key={item} value={item}>
                      Mark {statusLabel(item)}
                    </option>
                  ))}
                </AdminSelect>
                {hasAdvance ? (
                  <>
                    <AdminButton
                      type="button"
                      variant="secondary"
                      onClick={() => updateAdvance(order.id, "verified")}
                      disabled={order.payment?.advanceStatus === "verified"}
                    >
                      Verify advance
                    </AdminButton>
                    <AdminButton
                      type="button"
                      variant="secondary"
                      onClick={() => updateAdvance(order.id, "rejected")}
                      disabled={order.payment?.advanceStatus === "rejected"}
                    >
                      Reject advance
                    </AdminButton>
                    {order.payment?.balanceAmount > 0 ? (
                      <AdminButton
                        type="button"
                        variant="secondary"
                        className="col-span-2"
                        onClick={() => updatePayment(order.id, "paid")}
                      >
                        Mark fully paid
                      </AdminButton>
                    ) : null}
                  </>
                ) : (
                  <AdminButton
                    type="button"
                    variant="secondary"
                    className="col-span-2"
                    onClick={() => updatePayment(order.id, "paid")}
                  >
                    Mark paid
                  </AdminButton>
                )}
              </div>
              <OrderCourier order={order} couriers={couriers} onSaved={() => load()} />
            </Card>
          );
        })}
        {data && !data.items.length ? <p className="text-sm text-slate-500">No orders found.</p> : null}
      </div>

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
