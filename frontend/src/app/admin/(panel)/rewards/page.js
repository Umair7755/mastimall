"use client";

import { useEffect, useState } from "react";
import { MessageCircle, RefreshCw } from "@/components/icons";
import { Badge, Card, CardHeader, PageHeader, StatCard } from "@/components/admin/ui";
import { adminFetch, formatMoney } from "@/lib/admin";
import { CustomerAvatar, CustomerLink } from "@/components/admin/CustomerAvatar";
import { cn } from "@/lib/cn";
import { whatsappChatUrl } from "@/lib/phone";

const STATUS = {
  available: { label: "Waiting", tone: "indigo" },
  reserved: { label: "On an order", tone: "amber" },
  used: { label: "Used", tone: "green" },
  expired: { label: "Expired", tone: "slate" },
  void: { label: "Cancelled", tone: "rose" },
};

const FILTERS = [
  { id: "all", label: "All" },
  { id: "available", label: "Waiting" },
  { id: "used", label: "Used" },
  { id: "expired", label: "Expired" },
];

function day(value) {
  return value
    ? new Date(value).toLocaleDateString("en-PK", { day: "numeric", month: "short", timeZone: "Asia/Karachi" })
    : "—";
}

function daysLeft(value) {
  const days = Math.ceil((new Date(value) - Date.now()) / 86400000);
  return days <= 0 ? "today" : days === 1 ? "1 day left" : `${days} days left`;
}

/** A nudge to a customer whose reward is waiting. */
function reminderText(row) {
  return `Assalam o Alaikum ${row.name || ""}! Thank you for shopping with Masti Mall. You have 10% off your next order (up to Rs 500), valid until ${day(row.expiresAt)}. Just use this phone number at checkout: https://mastimall.pk`;
}

export default function RewardsPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    let cancelled = false;
    adminFetch("/admin/loyalty")
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tick]);

  const totals = data?.totals;
  const rows = (data?.rewards || []).filter((row) => filter === "all" || row.status === filter);
  const usedRate = totals && totals.issued ? Math.round((totals.used / totals.issued) * 100) : 0;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <PageHeader
        title="Rewards"
        description="Every delivered order earns 10% off the customer's next order (sale items too), up to Rs 500, for 30 days."
        actions={
          <button
            type="button"
            onClick={() => {
              setBusy(true);
              setTick((n) => n + 1);
            }}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <RefreshCw size={15} className={cn(busy && "animate-spin")} aria-hidden="true" />
            Refresh
          </button>
        }
      />

      {error ? <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}

      {totals ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Rewards given" value={totals.issued} hint="One per delivered order" tone="indigo" />
          <StatCard label="Waiting to be used" value={totals.waiting} hint="Customers who can come back" tone="amber" />
          <StatCard label="Used" value={totals.used} hint={`${usedRate}% came back and ordered`} tone="emerald" />
          <StatCard
            label="Sales from comebacks"
            value={formatMoney(totals.repeatSales)}
            hint={`Discount given ${formatMoney(totals.discountGiven)}`}
            tone="sky"
          />
        </div>
      ) : busy ? (
        <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
      ) : null}

      <Card>
        <CardHeader
          title="Customers and their rewards"
          description="Waiting rewards: send a WhatsApp reminder before they run out."
        />
        <div className="flex flex-wrap gap-1.5 border-b border-slate-100 px-3 py-2 sm:px-4">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold transition",
                filter === item.id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {rows.length ? (
          <ul className="divide-y divide-slate-100">
            {rows.map((row) => {
              const status = STATUS[row.status] || STATUS.available;
              return (
                <li key={row.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-3 sm:px-4">
                  <CustomerLink id={row.accountId} className="shrink-0 rounded-full">
                    <CustomerAvatar src={row.avatarUrl} name={row.name} size={36} />
                  </CustomerLink>
                  <div className="min-w-0 flex-1">
                    <CustomerLink id={row.accountId} className="block truncate text-sm font-semibold text-slate-900">
                      {row.name || "Customer"}
                    </CustomerLink>
                    <p className="text-xs text-slate-500">
                      {row.phone} · earned on {row.earnedFrom}
                      {row.usedOn ? ` · used on ${row.usedOn} (−${formatMoney(row.amount)})` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">
                      {row.status === "available" ? daysLeft(row.expiresAt) : `until ${day(row.expiresAt)}`}
                    </span>
                    <Badge tone={status.tone}>{status.label}</Badge>
                    {row.status === "available" ? (
                      <a
                        href={whatsappChatUrl(row.phone, reminderText(row))}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#25D366] px-2.5 text-xs font-semibold text-white hover:brightness-95"
                      >
                        <MessageCircle size={14} aria-hidden="true" />
                        Remind
                      </a>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-4 py-8 text-center text-sm text-slate-500">
            {busy ? "Loading…" : "No rewards yet. A reward appears when you mark an order as Delivered."}
          </p>
        )}
      </Card>
    </div>
  );
}
