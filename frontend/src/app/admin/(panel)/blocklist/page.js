"use client";

import { useEffect, useState } from "react";
import { Ban, Trash2 } from "@/components/icons";
import {
  AdminButton,
  AdminSelect,
  Badge,
  Card,
  FilterBar,
  PageHeader,
  Pagination,
} from "@/components/admin/ui";
import { adminFetch } from "@/lib/admin";
import { ALL_TIME, DateRangeFilter, applyRange } from "@/components/admin/DateRangeFilter";
import { confirmAction, notify } from "@/components/admin/dialogs";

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

function kindTone(kind) {
  if (kind === "user") return "indigo";
  if (kind === "guest") return "amber";
  if (kind === "phone") return "rose";
  if (kind === "email") return "slate";
  return "slate";
}

export default function AdminBlocklistPage() {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const [range, setRange] = useState(ALL_TIME);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");

  async function load({ nextQ = q, nextKind = kind, nextRange = range, nextPage = page, nextLimit = limit } = {}) {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(nextPage),
      limit: String(nextLimit),
      active: "1",
    });
    if (nextQ) params.set("q", nextQ);
    if (nextKind) params.set("kind", nextKind);
    applyRange(params, nextRange);
    try {
      setData(await adminFetch(`/admin/blocklist?${params}`));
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
  }, [page, limit, kind, range]);

  function search(event) {
    event.preventDefault();
    setPage(1);
    load({ nextPage: 1 });
  }

  async function unblock(row) {
    const ok = await confirmAction({
      title: `Unblock this ${row.kind} entry?`,
      detail: row.label || row.value,
      content: "They will be able to use the store again.",
      okText: "Unblock",
      tone: "warning",
    });
    if (!ok) return;
    setBusyId(row.id);
    try {
      await adminFetch(`/admin/blocklist/${row.id}`, { method: "DELETE" });
      notify.success("Unblocked");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  return (
    <div>
      <PageHeader
        title="Blocklist"
        description={
          range.from
            ? "Blocks added in these dates."
            : "One row per blocked account. Phone/email are still enforced from that account — no duplicate rows."
        }
        actions={
          <DateRangeFilter
            value={range}
            label="Blocked on"
            onChange={(next) => {
              setRange(next);
              setPage(1);
            }}
            className="w-full min-[420px]:w-56"
          />
        }
      />

      <Card className="mb-4 p-3">
        <FilterBar value={q} onChange={setQ} onSubmit={search} placeholder="Search name, phone, reason…">
          <AdminSelect
            className="lg:w-40"
            aria-label="Kind"
            value={kind}
            onChange={(e) => {
              setKind(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All kinds</option>
            <option value="user">User</option>
            <option value="guest">Guest</option>
            <option value="phone">Phone</option>
            <option value="email">Email</option>
          </AdminSelect>
        </FilterBar>
      </Card>

      {error ? <p className="mb-3 text-sm text-rose-600">{error}</p> : null}
      {loading && !data ? <p className="text-sm text-slate-500">Loading blocklist…</p> : null}

      <div data-list-top className="grid scroll-mt-16 grid-cols-1 gap-3">
        {(data?.items || []).length ? (
          data.items.map((row) => (
            <Card key={row.id} className="flex flex-col gap-3 px-3 py-3 sm:flex-row sm:items-start sm:justify-between sm:px-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Ban size={14} className="text-rose-500" aria-hidden="true" />
                  <p className="min-w-0 break-words text-sm font-semibold text-slate-900">{row.label || row.value}</p>
                  <Badge tone={kindTone(row.kind)}>{row.kind}</Badge>
                </div>
                <p className="mt-1 break-all text-xs text-slate-500">{row.value}</p>
                {row.reason ? <p className="mt-1 text-xs text-slate-600">{row.reason}</p> : null}
                <p className="mt-0.5 text-xs text-slate-400">Added {formatWhen(row.createdAt)}</p>
              </div>
              <AdminButton
                type="button"
                variant="secondary"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 text-xs"
                disabled={busyId === row.id}
                onClick={() => unblock(row)}
              >
                <Trash2 size={13} strokeWidth={2.25} aria-hidden="true" />
                {busyId === row.id ? "Unblocking…" : "Unblock"}
              </AdminButton>
            </Card>
          ))
        ) : !loading ? (
          <Card className="px-4 py-10 text-center text-sm text-slate-500">
            No active blocks. Block from a user profile or a cart row.
          </Card>
        ) : null}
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
