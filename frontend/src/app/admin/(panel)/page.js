"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  SalesAreaChart,
  StatusPieChart,
  TopProductsChart,
  VisitsAreaChart,
} from "@/components/admin/Charts";
import { Badge, Card, CardHeader, PageHeader, StatCard } from "@/components/admin/ui";
import { ALL_TIME, DateRangeFilter, rangeLabel, rangeQuery } from "@/components/admin/DateRangeFilter";
import { adminFetch, formatMoney } from "@/lib/admin";
import { CustomerAvatar } from "@/components/admin/CustomerAvatar";

function formatWhen(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString("en-PK", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

/** Adds the chosen dates to a link, so the page it opens shows the same dates. */
function withDates(href, range) {
  const dates = rangeQuery(range);
  if (!dates) return href;
  return `${href}${href.includes("?") ? "&" : "?"}${dates}`;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [range, setRange] = useState(ALL_TIME);
  const dates = rangeQuery(range);

  useEffect(() => {
    let alive = true;
    adminFetch(`/admin/dashboard${dates ? `?${dates}` : ""}`)
      .then((next) => {
        if (!alive) return;
        setData(next);
        setError("");
      })
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, [dates]);

  const header = (
    <PageHeader
      title="Dashboard"
      description="Live sales, visitors, abandoned carts and catalog health. Tap any card to open it."
      actions={
        <>
          <DateRangeFilter value={range} onChange={setRange} className="w-full min-[420px]:w-56" />
          <Link
            href="/admin/products/new"
            className="inline-flex h-10 items-center rounded-lg bg-indigo-600 px-3 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Add product
          </Link>
        </>
      }
    />
  );

  if (error && !data) return <div>{header}<p className="text-sm text-rose-600">{error}</p></div>;
  if (!data) return <div>{header}<p className="text-sm text-slate-500">Loading dashboard…</p></div>;

  const s = data.summary;
  const dated = Boolean(range.from);
  const period = rangeLabel(range);

  return (
    <div className="grid grid-cols-1 gap-4 lg:gap-5">
      {header}
      {error ? <p className="-mt-2 text-sm text-rose-600">{error}</p> : null}

      <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        <StatCard
          label="Visits today"
          value={s.visitsToday ?? 0}
          hint="Unique browsers today"
          tone="emerald"
          href="/admin/visitors?range=today"
        />
        <StatCard
          label={dated ? `Visits · ${period}` : "Visits all time"}
          value={s.visitsAllTime ?? 0}
          hint="Unique visitor-days"
          tone="sky"
          href={dated ? withDates("/admin/visitors", range) : "/admin/visitors?range=30d"}
        />
        <StatCard
          label="Left without buying"
          value={s.abandonedCarts ?? 0}
          hint="Shoppers (not items) · idle 2h+"
          tone="rose"
          href="/admin/carts?kind=abandoned"
        />
        <StatCard
          label="Shopping now"
          value={s.openCarts ?? 0}
          hint="Shoppers with items, not ordered yet"
          tone="amber"
          href="/admin/carts?kind=open"
        />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        <StatCard
          label={dated ? `Revenue · ${period}` : "Total revenue"}
          value={formatMoney(s.revenue)}
          hint="Counted after delivery only"
          tone="indigo"
          href={withDates("/admin/orders?status=delivered", range)}
        />
        <StatCard
          label="Today revenue"
          value={formatMoney(s.todayRevenue)}
          hint={`${s.todayOrders} orders today`}
          tone="emerald"
          href="/admin/orders?range=today"
        />
        <StatCard
          label={dated ? `Orders · ${period}` : "Total orders"}
          value={s.orderCount}
          hint={`Avg ${formatMoney(s.avgOrderValue)} (delivered)`}
          tone="sky"
          href={withDates("/admin/orders", range)}
        />
        <StatCard label="Customers" value={s.customerCount} hint={`${s.adminCount} admins`} tone="amber" href="/admin/users?role=customer" />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        <StatCard label="Active products" value={s.activeProducts} hint={`${s.productCount} total`} tone="indigo" href="/admin/products?status=active" />
        <StatCard label="Draft products" value={s.draftProducts} hint="Hidden from the store" tone="slate" href="/admin/products?status=draft" />
        <StatCard label="Low stock" value={s.lowStock} hint="1–5 units left" tone="amber" href="/admin/products?stock=low" />
        <StatCard label="Out of stock" value={s.outOfStock} hint={`${s.archivedProducts} archived`} tone="rose" href="/admin/products?stock=out" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.45fr_1fr]">
        <VisitsAreaChart data={data.visitsByDay || []} />
        <StatusPieChart data={data.ordersByStatus} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.45fr_1fr]">
        <SalesAreaChart data={data.salesByDay} />
        <TopProductsChart data={data.topProducts} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Left without buying"
            description="Shoppers who added items but did not order (idle 2h+)"
            action={
              <Link href="/admin/carts" className="-my-2 inline-flex min-h-11 items-center text-xs font-semibold text-indigo-600 hover:underline lg:my-0 lg:min-h-0">
                Open carts
              </Link>
            }
          />
          <div className="divide-y divide-slate-100">
            {(data.abandonedCartList || []).length ? (
              data.abandonedCartList.map((cart) => {
                const contact =
                  cart.contact?.phone || cart.contact?.email || cart.contact?.name
                    ? [cart.contact?.name, cart.contact?.phone, cart.contact?.email]
                        .filter(Boolean)
                        .join(" · ")
                    : cart.registered
                      ? "Registered (no contact on file)"
                      : "Guest · no contact yet";
                const titles = (cart.items || [])
                  .map((item) => `${item.title} ×${item.qty}`)
                  .join(", ");
                return (
                  <Link
                    key={cart.id}
                    href={`/admin/carts?kind=abandoned${cart.contact?.phone ? `&q=${encodeURIComponent(cart.contact.phone)}` : ""}`}
                    className="flex items-start justify-between gap-3 px-3 py-3 transition hover:bg-slate-50 sm:px-4"
                  >
                    <CustomerAvatar src={cart.avatarUrl} name={cart.contact?.name} size={32} className="mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {cart.itemCount} item{cart.itemCount === 1 ? "" : "s"}
                        {cart.registered ? " · account" : " · guest"}
                      </p>
                      <p className="break-words text-xs text-slate-500">{contact}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{titles || "—"}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs text-slate-500">{formatWhen(cart.lastSeenAt)}</p>
                      <Badge tone="rose">Abandoned</Badge>
                    </div>
                  </Link>
                );
              })
            ) : (
              <p className="px-4 py-8 text-center text-sm text-slate-500">
                No abandoned carts yet.{" "}
                <Link href="/admin/carts?kind=open" className="font-semibold text-indigo-600 hover:underline">
                  See open carts
                </Link>
              </p>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Recent orders"
            description="Latest checkouts"
            action={
              <Link href="/admin/orders" className="-my-2 inline-flex min-h-11 items-center text-xs font-semibold text-indigo-600 hover:underline lg:my-0 lg:min-h-0">
                View all
              </Link>
            }
          />
          <div className="divide-y divide-slate-100">
            {(data.recentOrders || []).length ? (
              data.recentOrders.map((order) => (
                <Link
                  key={order.id}
                  href={`/admin/orders?q=${encodeURIComponent(order.orderNumber)}`}
                  className="flex items-center justify-between gap-3 px-3 py-3 transition hover:bg-slate-50 sm:px-4"
                >
                  <CustomerAvatar src={order.avatarUrl} name={order.customer?.name} size={32} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">{order.orderNumber}</p>
                    <p className="truncate text-xs text-slate-500">
                      {order.customer?.name || "Guest"} · {order.customer?.city || "—"}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold tabular-nums">{formatMoney(order.total)}</p>
                    <Badge tone="indigo">{order.status}</Badge>
                  </div>
                </Link>
              ))
            ) : (
              <p className="px-4 py-8 text-center text-sm text-slate-500">No orders yet.</p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
