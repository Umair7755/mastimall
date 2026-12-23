"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Ban, PackageCheck, RotateCcw, ShoppingBag, ShieldOff } from "lucide-react";
import { StatusPieChart, UserOrdersTrendChart } from "@/components/admin/Charts";
import {
  AdminButton,
  AdminSelect,
  Badge,
  Card,
  CardHeader,
  PageHeader,
  Pagination,
  StatCard,
} from "@/components/admin/ui";
import { adminFetch, formatMoney } from "@/lib/admin";
import { cn } from "@/lib/cn";
import { confirmAction, notify } from "@/components/admin/dialogs";

const STATUSES = ["new", "confirmed", "packed", "shipped", "delivered", "cancelled", "returned"];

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
  if (method === "cod") return "COD";
  return method || "—";
}

export default function AdminUserDetailPage() {
  const params = useParams();
  const id = String(params?.id || "");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [blockBusy, setBlockBusy] = useState(false);

  async function load({ nextStatus = status, nextPage = page, nextLimit = limit } = {}) {
    if (!id) return;
    setLoading(true);
    const paramsQs = new URLSearchParams({
      page: String(nextPage),
      limit: String(nextLimit),
    });
    if (nextStatus) paramsQs.set("status", nextStatus);
    try {
      setData(await adminFetch(`/admin/customers/${id}?${paramsQs}`));
      setError("");
    } catch (err) {
      setError(err.message);
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, page, limit, status]);

  async function toggleBlock() {
    const customer = data?.customer;
    if (!customer || customer.role === "admin") return;
    const nextBlocked = !customer.blocked;
    const who = customer.name || customer.email || "this user";
    const ok = await confirmAction(
      nextBlocked
        ? { title: "Block this user?", detail: who, content: "They will see the blacklist popup and cannot shop.", okText: "Block" }
        : { title: "Unblock this user?", detail: who, content: "They will be able to shop again.", okText: "Unblock", tone: "warning" }
    );
    if (!ok) return;
    setBlockBusy(true);
    setError("");
    try {
      const path = nextBlocked
        ? `/admin/customers/${customer.id}/block`
        : `/admin/customers/${customer.id}/unblock`;
      const result = await adminFetch(path, { method: "POST", body: JSON.stringify({}) });
      setData((prev) => (prev ? { ...prev, customer: result.customer || { ...customer, blocked: nextBlocked } } : prev));
      notify.success(nextBlocked ? `${who} blocked` : `${who} unblocked`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBlockBusy(false);
    }
  }

  if (loading && !data) {
    return <p className="text-sm text-slate-500">Loading user order history…</p>;
  }

  if (error && !data) {
    return (
      <div className="grid gap-3">
        <p className="text-sm text-rose-600">{error}</p>
        <Link href="/admin/users" className="text-sm font-semibold text-indigo-600 hover:underline">
          ← Back to users
        </Link>
      </div>
    );
  }

  const customer = data.customer;
  // Their orders on the Orders page, found by phone (or email).
  const who = customer.phone || customer.email || "";
  const ordersHref = (status) => {
    if (!who) return undefined;
    const params = new URLSearchParams({ q: who });
    if (status) params.set("status", status);
    return `/admin/orders?${params}`;
  };
  const summary = data.summary || {};

  return (
    <div className="grid grid-cols-1 gap-4 lg:gap-5">
      <PageHeader
        title={customer.name || "Customer"}
        description={`${customer.email || "—"}${customer.phone ? ` · ${customer.phone}` : ""}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/users"
              className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm lg:h-10 font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft size={14} />
              Users
            </Link>
            <Badge tone={customer.role === "admin" ? "indigo" : "slate"}>{customer.role}</Badge>
            {customer.blocked ? <Badge tone="rose">Blocked</Badge> : null}
            {customer.role !== "admin" ? (
              <AdminButton
                type="button"
                variant={customer.blocked ? "secondary" : "danger"}
                className="inline-flex h-10 items-center gap-1.5 text-sm"
                disabled={blockBusy}
                onClick={toggleBlock}
              >
                {customer.blocked ? <ShieldOff size={14} /> : <Ban size={14} />}
                {blockBusy ? "Saving…" : customer.blocked ? "Unblock" : "Block user"}
              </AdminButton>
            ) : null}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        <StatCard label="Total orders" value={summary.orderCount || 0} hint="All statuses" tone="indigo" href={ordersHref("")} />
        <StatCard
          label="Cancelled"
          value={summary.cancelledCount || 0}
          hint="Track repeat cancellations"
          tone="rose"
          href={ordersHref("cancelled")}
        />
        <StatCard
          label="Delivered"
          value={summary.deliveredCount || 0}
          hint={`${summary.returnedCount || 0} returned`}
          tone="emerald"
          href={ordersHref("delivered")}
        />
        <StatCard
          label="Revenue"
          value={formatMoney(summary.revenue)}
          hint={`Delivered only · avg ${formatMoney(summary.avgOrderValue)}`}
          tone="amber"
          href={ordersHref("delivered")}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.2fr_1fr]">
        <UserOrdersTrendChart data={data.salesByDay || []} />
        <StatusPieChart data={data.ordersByStatus || []} />
      </div>

      <Card>
        <CardHeader
          title="Cancelled orders"
          description="Exact cancelled order history for this user"
          action={
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600">
              <Ban size={13} />
              {summary.cancelledCount || 0} cancelled
            </span>
          }
        />
        <div className="divide-y divide-slate-100">
          {(data.cancelledOrders || []).length ? (
            data.cancelledOrders.map((order) => (
              <div key={order.id} className="flex items-center justify-between gap-3 px-3 py-3 sm:px-4">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">{order.orderNumber}</p>
                  <p className="text-xs text-slate-500">
                    {order.createdAt
                      ? new Date(order.createdAt).toLocaleString("en-PK", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "—"}{" "}
                    · {order.items?.length || 0} item{(order.items?.length || 0) === 1 ? "" : "s"} ·{" "}
                    {paymentLabel(order.payment?.method)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-semibold tabular-nums">{formatMoney(order.total)}</p>
                  <Badge tone="rose">cancelled</Badge>
                </div>
              </div>
            ))
          ) : (
            <p className="px-4 py-8 text-center text-sm text-slate-500">No cancelled orders for this user.</p>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Full order history"
          description="Every order linked to this account / phone"
          action={
            <AdminSelect
              className="w-36 sm:w-44"
              aria-label="Order status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              {STATUSES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </AdminSelect>
          }
        />

        <ul data-list-top className="grid scroll-mt-16 grid-cols-1 divide-y divide-slate-100 lg:hidden">
          {(data.orders?.items || []).map((order) => (
            <li key={order.id} className="px-3 py-3 sm:px-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{order.orderNumber}</p>
                  <p className="text-xs text-slate-500">
                    {order.createdAt
                      ? new Date(order.createdAt).toLocaleDateString("en-PK", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : "—"}{" "}
                    · {order.customer?.city || "—"} · {paymentLabel(order.payment?.method)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-semibold tabular-nums">{formatMoney(order.total)}</p>
                  <Badge tone={tone(order.status)}>{order.status}</Badge>
                </div>
              </div>
              <ul className="mt-1 grid grid-cols-1 gap-0.5 text-sm text-slate-600">
                {(order.items || []).slice(0, 3).map((item, index) => (
                  <li key={`${order.id}-${index}`} className="truncate">
                    {item.qty} × {item.title}
                  </li>
                ))}
                {(order.items || []).length > 3 ? (
                  <li className="text-xs text-slate-500">+{order.items.length - 3} more</li>
                ) : null}
              </ul>
            </li>
          ))}
        </ul>

        <div className="hidden overflow-x-auto lg:block">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Order</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Items</th>
                <th className="px-4 py-3 font-semibold">Payment</th>
                <th className="px-4 py-3 font-semibold">Total</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data.orders?.items || []).map((order) => (
                <tr key={order.id} className="align-top hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{order.orderNumber}</p>
                    <p className="text-xs text-slate-500">{order.customer?.city || "—"}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {order.createdAt
                      ? new Date(order.createdAt).toLocaleDateString("en-PK", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <ul className="grid gap-0.5">
                      {(order.items || []).slice(0, 3).map((item, index) => (
                        <li key={`${order.id}-${index}`} className="truncate max-w-[220px]">
                          {item.qty} × {item.title}
                        </li>
                      ))}
                      {(order.items || []).length > 3 ? (
                        <li className="text-xs text-slate-400">+{(order.items || []).length - 3} more</li>
                      ) : null}
                    </ul>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{paymentLabel(order.payment?.method)}</td>
                  <td className="px-4 py-3 font-semibold tabular-nums">{formatMoney(order.total)}</td>
                  <td className="px-4 py-3">
                    <Badge tone={tone(order.status)}>{order.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!data.orders?.items?.length ? (
          <p className="px-4 py-8 text-center text-sm text-slate-500">No orders match this filter.</p>
        ) : null}

        {data.orders ? (
          <Pagination
            page={data.orders.page}
            pages={data.orders.pages}
            total={data.orders.total}
            limit={limit}
            onPageChange={setPage}
            onLimitChange={(next) => {
              setLimit(next);
              setPage(1);
            }}
          />
        ) : null}
      </Card>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <Card className="p-3 sm:p-4">
          <div className="flex items-center gap-2 text-indigo-600">
            <ShoppingBag size={16} className="shrink-0" />
            <p className="text-xs font-semibold leading-tight sm:uppercase sm:tracking-wide">Orders</p>
          </div>
          <p className="mt-2 font-display text-2xl font-semibold">{summary.orderCount || 0}</p>
        </Card>
        <Card className="p-3 sm:p-4">
          <div className="flex items-center gap-2 text-emerald-600">
            <PackageCheck size={16} className="shrink-0" />
            <p className="text-xs font-semibold leading-tight sm:uppercase sm:tracking-wide">Delivered</p>
          </div>
          <p className="mt-2 font-display text-2xl font-semibold">{summary.deliveredCount || 0}</p>
        </Card>
        <Card className="p-3 sm:p-4">
          <div className={cn("flex items-center gap-2", summary.cancelledCount ? "text-rose-600" : "text-slate-500")}>
            <RotateCcw size={16} className="shrink-0" />
            <p className="text-xs font-semibold leading-tight sm:uppercase sm:tracking-wide">Cancel rate</p>
          </div>
          <p className="mt-2 font-display text-2xl font-semibold">
            {summary.orderCount
              ? `${Math.round(((summary.cancelledCount || 0) / summary.orderCount) * 100)}%`
              : "0%"}
          </p>
        </Card>
      </div>
    </div>
  );
}
