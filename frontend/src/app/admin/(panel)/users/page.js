"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Phone, RefreshCw } from "@/components/icons";
import {
  AdminButton,
  AdminSelect,
  Badge,
  Card,
  DataTable,
  FilterBar,
  PageHeader,
  Pagination,
  StatCard,
} from "@/components/admin/ui";
import { adminFetch } from "@/lib/admin";
import { CustomerAvatar, CustomerLink } from "@/components/admin/CustomerAvatar";
import { ALL_TIME, DateRangeFilter, applyRange, pkToday, rangeFromSearch } from "@/components/admin/DateRangeFilter";
import { cn } from "@/lib/cn";
import { confirmAction, notify } from "@/components/admin/dialogs";

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading users…</p>}>
      <AdminUsersPageInner />
    </Suspense>
  );
}

function AdminUsersPageInner() {
  // Dashboard links: ?role=customer, ?range=today
  const searchParams = useSearchParams();
  const [q, setQ] = useState("");
  const [role, setRole] = useState(() => (["customer", "admin"].includes(searchParams.get("role")) ? searchParams.get("role") : ""));
  const [verified, setVerified] = useState("");
  const [range, setRange] = useState(() => rangeFromSearch(searchParams, ALL_TIME));
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");

  async function load({ nextQ = q, nextRole = role, nextVerified = verified, nextRange = range, nextPage = page, nextLimit = limit } = {}) {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(nextPage),
      limit: String(nextLimit),
      _t: String(Date.now()),
    });
    if (nextQ) params.set("q", nextQ);
    if (nextRole) params.set("role", nextRole);
    if (nextVerified) params.set("verified", nextVerified);
    applyRange(params, nextRange);
    try {
      setData(await adminFetch(`/admin/customers?${params}`));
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

  async function toggleBlock(row) {
    if (row.role === "admin") return;
    const nextBlocked = !row.blocked;
    const who = row.name || row.email || "this user";
    const ok = await confirmAction(
      nextBlocked
        ? { title: "Block this user?", detail: who, content: "They will see the blacklist popup and cannot shop.", okText: "Block" }
        : { title: "Unblock this user?", detail: who, content: "They will be able to shop again.", okText: "Unblock", tone: "warning" }
    );
    if (!ok) return;
    setBusyId(row.id);
    setError("");
    try {
      await adminFetch(
        nextBlocked ? `/admin/customers/${row.id}/block` : `/admin/customers/${row.id}/unblock`,
        { method: "POST", body: JSON.stringify({}) }
      );
      notify.success(nextBlocked ? `${who} blocked` : `${who} unblocked`);
      await load();
    } catch (err) {
      setError(err.message || "Could not update block status");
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
      key: "user",
      label: "User",
      render: (row) => (
        <CustomerLink id={row.id} className="group flex min-w-[190px] items-center gap-3">
          <CustomerAvatar src={row.avatarUrl} name={row.name || row.email} size={36} />
          <span className="min-w-0">
            <span className="block font-semibold text-slate-900 group-hover:text-indigo-700 group-hover:underline">{row.name || "—"}</span>
            <span className="mt-0.5 block truncate text-xs text-slate-500">{row.email || "—"}</span>
          </span>
        </CustomerLink>
      ),
    },
    {
      key: "phone",
      label: "Phone",
      render: (row) => <span className="tabular-nums text-slate-600">{row.phone || "—"}</span>,
    },
    {
      key: "email",
      label: "Email",
      render: (row) => <EmailBadge row={row} />,
    },
    {
      key: "status",
      label: "Status",
      render: (row) =>
        row.blocked ? <Badge tone="rose">Blocked</Badge> : <Badge tone="green">Active</Badge>,
    },
    {
      key: "orders",
      label: "Orders",
      render: (row) => (
        <span className="font-semibold tabular-nums text-slate-900">{row.orderCount || 0}</span>
      ),
    },
    {
      key: "createdAt",
      label: "Joined",
      render: (row) =>
        row.createdAt
          ? new Date(row.createdAt).toLocaleDateString("en-PK", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          : "—",
    },
    {
      key: "role",
      label: "Role",
      render: (row) => <RoleBadge role={row.role} />,
    },
    {
      key: "actions",
      label: "Actions",
      render: (row) => {
        const blocking = busyId === row.id;
        return (
          <div className="flex items-center gap-3 whitespace-nowrap">
            <Link href={`/admin/users/${row.id}`} className="text-xs font-semibold text-indigo-600 hover:underline">
              History
            </Link>
            {row.role !== "admin" ? (
              <button
                type="button"
                disabled={blocking}
                onClick={() => toggleBlock(row)}
                className={cn(
                  "text-xs font-semibold disabled:opacity-50",
                  row.blocked ? "text-emerald-700 hover:underline" : "text-rose-600 hover:underline"
                )}
              >
                {blocking ? "…" : row.blocked ? "Unblock" : "Block"}
              </button>
            ) : null}
          </div>
        );
      },
    },
  ];

  /** Phone version of a row. */
  function renderCard(row) {
    return (
      <>
        <div className="flex items-start justify-between gap-3">
          <CustomerLink id={row.id} className="shrink-0 rounded-full">
            <CustomerAvatar src={row.avatarUrl} name={row.name || row.email} size={40} />
          </CustomerLink>
          <div className="min-w-0 flex-1">
            <CustomerLink id={row.id} className="block break-words text-sm font-semibold text-slate-900">
              {row.name || "—"}
            </CustomerLink>
            <p className="break-all text-xs text-slate-500">{row.email || "No email"}</p>
            {row.phone ? (
              <a
                href={`tel:${row.phone.replace(/[^\d+]/g, "")}`}
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold tabular-nums text-indigo-600"
              >
                <Phone size={14} aria-hidden="true" />
                {row.phone}
              </a>
            ) : null}
          </div>
          <div className="shrink-0 text-right">
            {row.blocked ? <Badge tone="rose">Blocked</Badge> : <Badge tone="green">Active</Badge>}
            <div className="mt-1">
              <EmailBadge row={row} />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {row.orderCount || 0} order{row.orderCount === 1 ? "" : "s"}
            </p>
            {row.createdAt ? (
              <p className="text-xs text-slate-500">
                Joined {new Date(row.createdAt).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "2-digit" })}
              </p>
            ) : null}
          </div>
        </div>
        <div className="mt-2 flex items-center gap-2 [&>a]:flex-1 [&>button]:flex-1">
          <RoleBadge role={row.role} />
          <Link
            href={`/admin/users/${row.id}`}
            className="inline-flex h-11 items-center justify-center rounded-lg border border-indigo-200 bg-indigo-50 text-sm font-semibold text-indigo-700"
          >
            History
          </Link>
          {row.role !== "admin" ? (
            <button
              type="button"
              disabled={busyId === row.id}
              onClick={() => toggleBlock(row)}
              className={cn(
                "inline-flex h-11 items-center justify-center rounded-lg border text-sm font-semibold disabled:opacity-50",
                row.blocked ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-rose-200 bg-rose-50 text-rose-700"
              )}
            >
              {busyId === row.id ? "…" : row.blocked ? "Unblock" : "Block"}
            </button>
          ) : null}
        </div>
      </>
    );
  }

  function changeRange(next) {
    setRange(next);
    setPage(1);
    load({ nextRange: next, nextPage: 1 });
  }

  function changeRole(next) {
    setRole(next);
    setPage(1);
    load({ nextRole: next, nextPage: 1 });
  }

  return (
    <div>
      <PageHeader
        title="Users"
        description={range.from ? "Accounts created in these dates (Pakistan time)." : "Live from the database — admins first, then newest signups."}
        actions={
          <>
            <DateRangeFilter value={range} onChange={changeRange} label="Joined" className="min-w-0 flex-1 min-[420px]:w-52 min-[420px]:flex-none" />
            <AdminButton type="button" variant="secondary" onClick={() => load()} disabled={loading}>
              <RefreshCw size={14} className={loading ? "animate-spin" : undefined} />
              Refresh
            </AdminButton>
          </>
        }
      />

      {data?.stats ? (
        <div className="mb-4 grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
          <StatCard
            label="Customers"
            value={data.stats.customerCount ?? 0}
            hint={`${data.stats.adminCount ?? 0} admins`}
            tone="indigo"
            active={role === "customer"}
            onClick={() => changeRole(role === "customer" ? "" : "customer")}
          />
          <StatCard
            label="New today"
            value={data.stats.newToday ?? 0}
            hint="Accounts created today"
            tone="emerald"
            active={range.preset === "today"}
            onClick={() => changeRange(range.preset === "today" ? ALL_TIME : { preset: "today", from: pkToday(), to: pkToday() })}
          />
          <StatCard
            label="Store visits today"
            value={data.stats.visitsToday ?? 0}
            hint="Unique shoppers who opened the store"
            tone="sky"
            href="/admin/visitors?range=today"
          />
          <StatCard
            label="Signed-in visits today"
            value={data.stats.signedInVisitsToday ?? 0}
            hint="Logged-in users who visited today"
            tone="amber"
            href="/admin/visitors?range=today&filter=known"
          />
        </div>
      ) : null}

      <Card className="mb-4 p-3">
        <FilterBar value={q} onChange={setQ} onSubmit={search} placeholder="Search name, email, phone…">
          <AdminSelect
            className="lg:w-44"
            aria-label="Role"
            value={role}
            onChange={(e) => changeRole(e.target.value)}
          >
            <option value="">All roles</option>
            <option value="customer">Customers</option>
            <option value="admin">Admins</option>
          </AdminSelect>
          <AdminSelect
            className="lg:w-44"
            aria-label="Email"
            value={verified}
            onChange={(e) => {
              setVerified(e.target.value);
              setPage(1);
              load({ nextVerified: e.target.value, nextPage: 1 });
            }}
          >
            <option value="">All emails</option>
            <option value="yes">Verified</option>
            <option value="no">Not verified</option>
          </AdminSelect>
        </FilterBar>
      </Card>

      {error ? <p className="mb-3 text-sm text-rose-600">{error}</p> : null}

      <Card>
        {loading && !data ? <p className="px-4 py-8 text-center text-sm text-slate-500">Loading…</p> : null}
        {data ? (
          <>
            <DataTable columns={columns} rows={data.items} renderCard={renderCard} empty="No users found." />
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

/** Proved with the emailed code or Google. Nobody was asked before codes existed. */
function EmailBadge({ row }) {
  if (row.role === "admin") return <span className="text-slate-400">—</span>;
  return row.emailVerified ? <Badge tone="green">Verified</Badge> : <Badge tone="amber">Not verified</Badge>;
}

function RoleBadge({ role }) {
  return (
    <span className={cn("inline-flex h-7 shrink-0 items-center rounded-full px-2.5 text-xs font-semibold", role === "admin" ? "bg-indigo-50 text-indigo-700" : "bg-slate-100 text-slate-600")}>
      {role === "admin" ? "Admin" : "Customer"}
    </span>
  );
}
