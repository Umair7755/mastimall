"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDownLeft, ArrowRightLeft, ArrowUpRight, Download, Pencil, Plus, Trash2 } from "@/components/icons";
import { AdminButton, AdminField, AdminInput, Badge, Card, CardHeader, PageHeader, StatCard } from "@/components/admin/ui";
import { adminFetch, formatMoney } from "@/lib/admin";
import { cn } from "@/lib/cn";
import { MoneyEntryForm } from "@/components/admin/money/MoneyEntryForm";
import { CourierPayments } from "@/components/admin/money/CourierPayments";
import { ACCOUNTS, ACCOUNT_LABEL, KIND_LABEL, PRESETS, niceDate, presetRange } from "@/components/admin/money/moneyBits";
import { confirmAction, notify, showAlert } from "@/components/admin/dialogs";
import { FINANCE_TABS, financeHref, financeTabFrom } from "@/components/admin/money/financeTabs";

const TABS = FINANCE_TABS;

/** Everything the Money page shows for these dates. */
async function fetchMoney(range) {
  const fresh = `_t=${Date.now()}`;
  const q = `from=${range.from}&to=${range.to}&${fresh}`;
  const get = (path) => adminFetch(path, { cache: "no-store" });
  try {
    const [s, p, b, st] = await Promise.all([
      get(`/admin/money/summary?${q}`),
      get(`/admin/money/pending?${fresh}`),
      get(`/admin/money/book?${q}`),
      get(`/admin/money/settings?${fresh}`),
    ]);
    return { summary: s.summary, pending: p, book: b.rows, settings: st.settings };
  } catch (err) {
    return { error: err.message };
  }
}

export default function AdminMoneyPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
      <MoneyScreen />
    </Suspense>
  );
}

function MoneyScreen() {
  // The tab lives in the address (?tab=couriers): sidebar links, breadcrumbs and Back all work.
  const router = useRouter();
  const searchParams = useSearchParams();
  const tab = financeTabFrom(searchParams);
  const setTab = useCallback(
    (id) => {
      if (id === tab) return;
      router.push(financeHref(id), { scroll: false });
    },
    [router, tab]
  );
  const [preset, setPreset] = useState("month");
  const [range, setRange] = useState(() => presetRange("month"));
  const [summary, setSummary] = useState(null);
  const [pending, setPending] = useState(null);
  const [book, setBook] = useState(null);
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState("");
    const [payCourier, setPayCourier] = useState("");
  const [bookFilter, setBookFilter] = useState("");

  const apply = useCallback((data) => {
    if (data.error) return setError(data.error);
    setSummary(data.summary);
    setPending(data.pending);
    setBook(data.book);
    setSettings(data.settings);
    setError("");
  }, []);

  const load = useCallback(
    () =>
      fetchMoney(range).then((data) => {
        if (data.error) notify.error(`Saved, but the list could not refresh: ${data.error}`);
        apply(data);
      }),
    [range, apply]
  );

  /** Put a just-saved entry in the list straight away (same shape and order as the server's cash book). */
  const showSaved = useCallback(
    (entry) => {
      if (!entry?.id) return;
      const row = {
        source: "entry",
        id: entry.id,
        date: entry.date,
        kind: entry.kind,
        label: entry.kind === "transfer" ? `Transfer ${entry.account} → ${entry.toAccount}` : entry.category || entry.kind,
        note: entry.note || "",
        account: entry.account,
        toAccount: entry.toAccount || "",
        in: entry.kind === "capital" || entry.kind === "income" ? entry.amount : 0,
        out: entry.kind === "expense" || entry.kind === "withdrawal" ? entry.amount : 0,
        amount: entry.amount,
        createdAt: entry.createdAt || new Date().toISOString(),
      };
      const inRange = row.date >= range.from && row.date <= range.to;
      setBook((rows) => {
        const rest = (rows || []).filter((r) => !(r.source === "entry" && r.id === row.id));
        const next = inRange ? [row, ...rest] : rest;
        return next.sort((a, b) => (a.date === b.date ? String(b.createdAt || "").localeCompare(String(a.createdAt || "")) : b.date.localeCompare(a.date)));
      });
      if (!inRange) notify.info(`Saved for ${niceDate(row.date)}, outside the dates on show (${niceDate(range.from)} – ${niceDate(range.to)}).`);
    },
    [range]
  );

  useEffect(() => {
    let alive = true;
    fetchMoney(range).then((data) => {
      if (alive) apply(data);
    });
    return () => {
      alive = false;
    };
  }, [range, apply]);

  function pickPreset(id) {
    setPreset(id);
    if (id !== "custom") setRange(presetRange(id));
  }

  const [editing, setEditing] = useState(null);
  function editEntry(row) {
    setEditing({ id: row.id, date: row.date, kind: row.kind, amount: row.amount, account: row.account, toAccount: row.toAccount, category: row.kind === "transfer" ? "" : row.label === row.kind ? "" : row.label, note: row.note });
    setTab(row.kind === "expense" ? "expenses" : "capital");
    setScrollToForm(true);
  }

  // After the tab has changed (it is a navigation now), bring the edit form into view.
  const [scrollToForm, setScrollToForm] = useState(false);
  useEffect(() => {
    if (!scrollToForm || (tab !== "expenses" && tab !== "capital")) return undefined;
    const id = window.requestAnimationFrame(() => {
      document.getElementById("money-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
      setScrollToForm(false);
    });
    return () => window.cancelAnimationFrame(id);
  }, [scrollToForm, tab]);

  async function removeEntry(row) {
    const ok = await confirmAction({
      title: "Delete this entry?",
      detail: `${row.label} · ${formatMoney(row.amount)} · ${niceDate(row.date)}`,
      content: "Your totals will update. This cannot be undone.",
      okText: "Delete",
    });
    if (!ok) return;
    try {
      await adminFetch(`/admin/money/entries/${row.id}`, { method: "DELETE" });
      notify.success("Entry deleted");
      load();
    } catch (err) {
      showAlert({ title: "Could not delete the entry", content: err.message });
    }
  }

  const exportHref = `/api/admin/money/export?from=${range.from}&to=${range.to}`;

  return (
    <div>
      <PageHeader
        title="Finance"
        description="All your cash in and cash out in one place."
        actions={
          <>
            <a
              href={exportHref}
              className="inline-flex h-10 min-h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 lg:min-h-0"
            >
              <Download size={16} aria-hidden="true" /> Excel
            </a>
          </>
        }
      />

      {/* tabs */}
      <div className="mb-4 flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            data-finance-tab={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "h-10 shrink-0 rounded-lg px-3.5 text-sm font-semibold transition",
              tab === t.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
            )}
          >
            {t.label}
            {t.id === "couriers" && pending?.totalOwed > 0 ? (
              <span className="ml-1.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[11px] text-amber-800">{formatMoney(pending.totalOwed)}</span>
            ) : null}
          </button>
        ))}
      </div>

      {/* period */}
      {tab === "couriers" || tab === "settings" ? null : (
      <Card className="mb-3 p-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => pickPreset(p.id)}
              className={cn(
                "h-9 rounded-full px-3 text-sm font-semibold transition",
                preset === p.id ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              )}
            >
              {p.label}
            </button>
          ))}
          <div className="flex items-center gap-1.5">
            <AdminInput
              type="date"
              className="h-9 w-[9.5rem]"
              aria-label="From date"
              value={range.from}
              max={range.to}
              onChange={(e) => {
                setPreset("custom");
                setRange((r) => ({ ...r, from: e.target.value || r.from }));
              }}
            />
            <span className="text-slate-400">–</span>
            <AdminInput
              type="date"
              className="h-9 w-[9.5rem]"
              aria-label="To date"
              value={range.to}
              min={range.from}
              onChange={(e) => {
                setPreset("custom");
                setRange((r) => ({ ...r, to: e.target.value || r.to }));
              }}
            />
          </div>
        </div>
      </Card>
      )}

      {error ? <p className="mb-3 text-sm text-rose-600">{error}</p> : null}

      {!summary ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : tab === "overview" ? (
        <Overview
          summary={summary}
          onOpen={(nextTab, nextFilter) => {
            setTab(nextTab);
            if (nextFilter !== undefined) setBookFilter(nextFilter);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      ) : tab === "expenses" || tab === "capital" ? (
        <EntryTab
          key={tab}
          kinds={tab === "expenses" ? ["expense"] : ["capital", "income", "withdrawal", "transfer"]}
          title={tab === "expenses" ? "Add an expense" : "Add capital, income, withdrawal or transfer"}
          listTitle={tab === "expenses" ? "Expenses" : "Capital & cash entries"}
          rows={(book || []).filter((r) => r.source === "entry" && (tab === "expenses" ? r.kind === "expense" : r.kind !== "expense"))}
          range={range}
          editing={editing && (editing.kind === "expense") === (tab === "expenses") ? editing : null}
          onStopEdit={() => setEditing(null)}
          expenseTypes={settings?.expenseTypes || []}
          onSaved={(entry) => {
            setEditing(null);
            showSaved(entry);
            load();
          }}
          onEdit={editEntry}
          onDelete={removeEntry}
        />
      ) : tab === "couriers" ? (
        <CourierPayments key={payCourier} pending={pending} startCourier={payCourier} onChanged={load} />
      ) : tab === "book" ? (
        <CashBook
          rows={book || []}
          filter={bookFilter}
          onFilter={setBookFilter}
          onEdit={editEntry}
          onDelete={removeEntry}
          range={range}
        />
      ) : (
        <MoneySettings settings={settings} onSaved={setSettings} />
      )}
    </div>
  );
}

/* ---------------- overview ---------------- */

function Overview({ summary, onOpen }) {
  const s = summary;
  const maxExpense = Math.max(1, ...s.expensesByType.map((e) => e.amount));
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Money in" value={formatMoney(s.cashIn.total)} hint="Couriers + online + other" tone="emerald" onClick={() => onOpen("book", "in")} />
        <StatCard label="Money out" value={formatMoney(s.cashOut.total)} hint="Expenses + withdrawals" tone="rose" onClick={() => onOpen("book", "out")} />
        <StatCard label="Net cash flow" value={`${s.net < 0 ? "−" : ""}${formatMoney(Math.abs(s.net))}`} hint="Money in − money out (capital not counted)" tone={s.net < 0 ? "rose" : "indigo"} onClick={() => onOpen("book", "")} />
        <StatCard label="Pending from couriers" value={formatMoney(s.pending.totalOwed)} hint={`${formatMoney(s.pending.totalOnTheWay)} more on the way`} tone="amber" onClick={() => onOpen("couriers")} />
      </div>

      {/* accounts */}
      <Card>
        <CardHeader title="Where your money is now" description="All time: capital, courier payments, online payments, minus expenses." />
        <div className="grid grid-cols-2 gap-px bg-slate-100 sm:grid-cols-5">
          {ACCOUNTS.map((a) => (
            <div key={a.id} className="bg-white p-3 sm:p-4">
              <p className="text-xs font-semibold text-slate-500">{a.label}</p>
              <p className={cn("mt-1 text-lg font-semibold tabular-nums", s.balances[a.id] < 0 ? "text-rose-600" : "text-slate-900")}>
                {s.balances[a.id] < 0 ? "−" : ""}
                {formatMoney(Math.abs(s.balances[a.id]))}
              </p>
            </div>
          ))}
          <div className="col-span-2 bg-indigo-50 p-3 sm:col-span-1 sm:p-4">
            <p className="text-xs font-semibold text-indigo-700">Total</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-indigo-900">{formatMoney(s.totalBalance)}</p>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* couriers */}
        <Card>
          <CardHeader title="Couriers" description="Money they collected from customers and still owe you." />
          {!s.pending.couriers.length ? (
            <p className="p-4 text-sm text-slate-500">No parcels with couriers right now.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {s.pending.couriers.map((c) => (
                <li key={c.courier} className="flex items-center gap-3 px-3 py-3 sm:px-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900">
                      {c.courier} owes <span className="tabular-nums">{formatMoney(c.owed)}</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {c.owedCount} delivered parcel{c.owedCount === 1 ? "" : "s"}
                      {c.owedCount ? (
                        <span className={c.oldestDays >= 7 ? "font-semibold text-rose-600" : ""}> · oldest {c.oldestDays} day{c.oldestDays === 1 ? "" : "s"}</span>
                      ) : null}
                      {c.onTheWayCount ? ` · ${c.onTheWayCount} on the way (${formatMoney(c.onTheWay)})` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {s.pending.unassigned.delivered ? (
            <p className="border-t border-slate-100 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 sm:px-4">
              {s.pending.unassigned.delivered} delivered COD order{s.pending.unassigned.delivered === 1 ? " has" : "s have"} no courier picked ({formatMoney(s.pending.unassigned.amount)}). Pick the courier in Orders.
            </p>
          ) : null}
        </Card>

        {/* money in */}
        <Card>
          <CardHeader title="Money in" description={`${niceDate(s.from)} – ${niceDate(s.to)}`} />
          <ul className="divide-y divide-slate-100 text-sm">
            {s.receivedByCourier.map((r) => (
              <Line key={r.courier} label={`From ${r.courier}`} value={r.amount} />
            ))}
            {!s.receivedByCourier.length ? <Line label="From couriers" value={0} /> : null}
            <Line label="Online (JazzCash, EasyPaisa, bank)" value={s.cashIn.online} />
            <Line label="Other income" value={s.cashIn.otherIncome} />
            <Line label="Total money in" value={s.cashIn.total} strong />
            {s.courierKept ? <Line label="Kept by couriers (their charges)" value={s.courierKept} muted /> : null}
            {s.capital ? <Line label="Capital you added" value={s.capital} muted /> : null}
            <Line label={`Orders placed (${s.sales.placedCount})`} value={s.sales.placed} muted />
            <Line label={`Orders delivered (${s.sales.deliveredCount})`} value={s.sales.delivered} muted />
          </ul>
        </Card>
      </div>

      {/* expenses */}
      <Card>
        <CardHeader
          title="Expenses"
          description={`${niceDate(s.from)} – ${niceDate(s.to)}`}
        />
        {!s.expensesByType.length ? (
          <p className="p-4 text-sm text-slate-500">No expenses in these dates.</p>
        ) : (
          <ul className="grid gap-2.5 p-3 sm:p-4">
            {s.expensesByType.map((e) => (
              <li key={e.type}>
                <div className="flex justify-between text-sm">
                  <span className="font-semibold text-slate-800">{e.type}</span>
                  <span className="tabular-nums text-slate-700">{formatMoney(e.amount)}</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-rose-400" style={{ width: `${Math.round((e.amount / maxExpense) * 100)}%` }} />
                </div>
              </li>
            ))}
            <li className="flex justify-between border-t border-slate-100 pt-2 text-sm font-semibold">
              <span>Total expenses</span>
              <span className="tabular-nums">{formatMoney(s.cashOut.expenses)}</span>
            </li>
            {s.cashOut.withdrawals ? (
              <li className="flex justify-between text-sm text-slate-500">
                <span>Your withdrawals</span>
                <span className="tabular-nums">{formatMoney(s.cashOut.withdrawals)}</span>
              </li>
            ) : null}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Line({ label, value, strong, muted }) {
  return (
    <li className={cn("flex justify-between gap-3 px-3 py-2.5 sm:px-4", strong && "bg-emerald-50 font-semibold text-emerald-900", muted && "text-slate-500")}>
      <span>{label}</span>
      <span className="tabular-nums">{formatMoney(value)}</span>
    </li>
  );
}

/* ---------------- expenses / capital tabs ---------------- */

function EntryTab({ kinds, title, listTitle, rows, range, editing, onStopEdit, expenseTypes, onSaved, onEdit, onDelete }) {
  const [round, setRound] = useState(0); // new key after each save gives an empty form
  const total = (kind) => rows.filter((r) => r.kind === kind).reduce((sum, r) => sum + r.amount, 0);
  const totals = kinds.length === 1 ? [{ label: "Total", value: total(kinds[0]) }] : [
    { label: "Capital", value: total("capital") },
    { label: "Other income", value: total("income") },
    { label: "Withdrawals", value: total("withdrawal") },
  ];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <div id="money-form" className="scroll-mt-20">
        <MoneyEntryForm
          key={editing ? `edit-${editing.id}` : `new-${round}`}
          entry={editing}
          initialKind={kinds[0]}
          kinds={kinds}
          title={title}
          expenseTypes={expenseTypes}
          onCancel={onStopEdit}
          onDone={(entry) => {
            setRound((n) => n + 1);
            onSaved(entry);
          }}
        />
      </div>
      <Card>
        <CardHeader title={listTitle} description={`${niceDate(range.from)} – ${niceDate(range.to)}`} />
        <div className="flex flex-wrap gap-x-5 gap-y-1 border-b border-slate-100 px-3 py-2.5 text-sm sm:px-4">
          {totals.map((t) => (
            <p key={t.label} className="text-slate-500">
              {t.label} <b className="tabular-nums text-slate-900">{formatMoney(t.value)}</b>
            </p>
          ))}
        </div>
        {!rows.length ? (
          <p className="p-4 text-sm text-slate-500">Nothing in these dates yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold capitalize text-slate-900">{r.kind === "transfer" ? `${ACCOUNT_LABEL[r.account]} → ${ACCOUNT_LABEL[r.toAccount]}` : r.label === r.kind ? KIND_LABEL[r.kind] : r.label}</p>
                  <p className="truncate text-xs text-slate-500">
                    {niceDate(r.date)}
                    {r.kind !== "transfer" ? ` · ${ACCOUNT_LABEL[r.account] || r.account}` : ""}
                    {kinds.length > 1 && r.kind !== "transfer" && r.label !== r.kind ? ` · ${KIND_LABEL[r.kind]}` : ""}
                    {r.note ? ` · ${r.note}` : ""}
                  </p>
                </div>
                <p className={cn("shrink-0 text-sm font-semibold tabular-nums", r.in ? "text-emerald-700" : r.out ? "text-rose-700" : "text-slate-700")}>
                  {r.in ? "+" : r.out ? "−" : ""}
                  {formatMoney(r.amount)}
                </p>
                <button type="button" onClick={() => onEdit(r)} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label={`Edit ${r.label}`}>
                  <Pencil size={14} aria-hidden="true" />
                </button>
                <button type="button" onClick={() => onDelete(r)} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-rose-500 hover:bg-rose-50" aria-label={`Delete ${r.label}`}>
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

/* ---------------- cash book ---------------- */

const BOOK_FILTERS = [
  { id: "", label: "All" },
  { id: "in", label: "Money in" },
  { id: "out", label: "Money out" },
  { id: "expense", label: "Expenses" },
  { id: "courier", label: "Couriers" },
  { id: "online", label: "Online" },
  { id: "capital", label: "Capital" },
  { id: "transfer", label: "Transfers" },
];

function CashBook({ rows, filter, onFilter, onEdit, onDelete, range }) {
  const shown = rows.filter((r) => {
    if (!filter) return true;
    if (filter === "in") return r.in > 0;
    if (filter === "out") return r.out > 0;
    return r.kind === filter;
  });
  const totalIn = shown.reduce((sum, r) => sum + (r.in || 0), 0);
  const totalOut = shown.reduce((sum, r) => sum + (r.out || 0), 0);
  return (
    <Card>
      <CardHeader
        title="Cash book"
        description={`${niceDate(range.from)} – ${niceDate(range.to)} · in ${formatMoney(totalIn)} · out ${formatMoney(totalOut)}`}
      />
      <div className="flex gap-1.5 overflow-x-auto border-b border-slate-100 p-2.5">
        {BOOK_FILTERS.map((f) => (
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
      {!shown.length ? (
        <p className="p-4 text-sm text-slate-500">Nothing in these dates.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {shown.map((r) => (
            <li key={`${r.source}-${r.id}`} className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
              <span
                className={cn(
                  "grid h-9 w-9 shrink-0 place-items-center rounded-full",
                  r.in ? "bg-emerald-50 text-emerald-600" : r.out ? "bg-rose-50 text-rose-600" : "bg-indigo-50 text-indigo-600"
                )}
                aria-hidden="true"
              >
                {r.in ? <ArrowDownLeft size={16} /> : r.out ? <ArrowUpRight size={16} /> : <ArrowRightLeft size={16} />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold capitalize text-slate-900">{r.label}</p>
                <p className="truncate text-xs text-slate-500">
                  {niceDate(r.date)} · {r.kind === "transfer" ? `${ACCOUNT_LABEL[r.account]} → ${ACCOUNT_LABEL[r.toAccount]}` : ACCOUNT_LABEL[r.account] || r.account}
                  {r.note ? ` · ${r.note}` : ""}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className={cn("text-sm font-semibold tabular-nums", r.in ? "text-emerald-700" : r.out ? "text-rose-700" : "text-slate-700")}>
                  {r.in ? "+" : r.out ? "−" : ""}
                  {formatMoney(r.amount)}
                </p>
                <Badge tone={r.in ? "green" : r.out ? "rose" : "indigo"}>{KIND_LABEL[r.kind] || r.kind}</Badge>
              </div>
              {r.source === "entry" ? (
                <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
                  <button type="button" onClick={() => onEdit(r)} className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label={`Edit ${r.label}`}>
                    <Pencil size={14} aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => onDelete(r)} className="grid h-8 w-8 place-items-center rounded-lg text-rose-500 hover:bg-rose-50" aria-label={`Delete ${r.label}`}>
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <span className="w-8 shrink-0 sm:w-[4.25rem]" aria-hidden="true" />
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/* ---------------- settings ---------------- */

function MoneySettings({ settings, onSaved }) {
  const [couriers, setCouriers] = useState(() => settings?.couriers || []);
  const [types, setTypes] = useState(() => (settings?.expenseTypes || []).join(", "));
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setMsg(null);
    const list = couriers.map((c) => ({ name: c.name.trim(), trackUrl: (c.trackUrl || "").trim() })).filter((c) => c.name);
    const expenseTypes = types.split(",").map((t) => t.trim()).filter(Boolean);
    if (!list.length) return setMsg({ bad: true, text: "Keep at least one courier." });
    if (!expenseTypes.length) return setMsg({ bad: true, text: "Keep at least one expense type." });
    setBusy(true);
    try {
      const res = await adminFetch("/admin/money/settings", { method: "PUT", body: JSON.stringify({ couriers: list, expenseTypes }) });
      onSaved(res.settings);
      setCouriers(res.settings.couriers);
      setMsg({ bad: false, text: "Saved." });
    } catch (err) {
      setMsg({ bad: true, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader title="Couriers" description="Shown in Orders. Tracking link: paste the courier's tracking page address and put {n} where the tracking number goes." />
        <div className="grid gap-2 p-3 sm:p-4">
          {couriers.map((c, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[12rem_1fr_auto]">
              <AdminInput
                aria-label="Courier name"
                value={c.name}
                placeholder="Courier name"
                onChange={(e) => setCouriers((list) => list.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
              />
              <AdminInput
                aria-label="Tracking link"
                value={c.trackUrl || ""}
                placeholder="Tracking link with {n} (optional)"
                onChange={(e) => setCouriers((list) => list.map((x, j) => (j === i ? { ...x, trackUrl: e.target.value } : x)))}
              />
              <AdminButton type="button" variant="ghost" onClick={() => setCouriers((list) => list.filter((_, j) => j !== i))} aria-label={`Remove ${c.name || "courier"}`}>
                <Trash2 size={15} aria-hidden="true" />
              </AdminButton>
            </div>
          ))}
          <AdminButton type="button" variant="secondary" className="sm:w-fit" onClick={() => setCouriers((list) => [...list, { name: "", trackUrl: "" }])}>
            <Plus size={15} aria-hidden="true" /> Add courier
          </AdminButton>
        </div>
      </Card>
      <Card>
        <CardHeader title="Expense types" description="Separate with commas." />
        <div className="p-3 sm:p-4">
          <AdminField label="Types">
            <AdminInput value={types} onChange={(e) => setTypes(e.target.value)} />
          </AdminField>
        </div>
      </Card>
      <div className="flex items-center gap-3">
        <AdminButton type="button" onClick={save} disabled={busy}>
          {busy ? "Saving…" : "Save settings"}
        </AdminButton>
        {msg ? <p className={cn("text-sm font-semibold", msg.bad ? "text-rose-600" : "text-emerald-700")}>{msg.text}</p> : null}
      </div>
    </div>
  );
}
