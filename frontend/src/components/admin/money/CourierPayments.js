"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckSquare, Square, Undo2 } from "@/components/icons";
import { AdminButton, AdminField, AdminInput, AdminSelect, Badge, Card, CardHeader } from "@/components/admin/ui";
import { adminFetch, formatMoney } from "@/lib/admin";
import { cn } from "@/lib/cn";
import { ACCOUNTS, ACCOUNT_LABEL, niceDate, pkToday } from "@/components/admin/money/moneyBits";
import { confirmAction, notify, showAlert } from "@/components/admin/dialogs";

/**
 * Courier payments: tick the delivered parcels a courier just paid for, enter what reached the account,
 * and the difference (what the courier kept) is worked out. Past payments can be undone.
 */
export function CourierPayments({ pending, startCourier, onChanged }) {
  const couriers = pending?.couriers || [];
  const firstOwed = couriers.find((c) => c.owedCount > 0)?.courier || "";
  const [courier, setCourier] = useState(startCourier || firstOwed);
  const row = couriers.find((c) => c.courier === courier);
  const parcels = useMemo(() => row?.orders || [], [row]);
  const [picked, setPicked] = useState(() => new Set());
  const [received, setReceived] = useState("");
  const [date, setDate] = useState(pkToday());
  const [account, setAccount] = useState("bank");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [history, setHistory] = useState(null);

  // A new courier or a fresh list: start with every parcel ticked.
  const listKey = `${courier}|${parcels.map((p) => p.id).join(",")}`;
  const [seenKey, setSeenKey] = useState("");
  if (seenKey !== listKey) {
    setSeenKey(listKey);
    setPicked(new Set(parcels.map((p) => p.id)));
    setReceived("");
  }
  // The picked courier has nothing waiting any more (just paid): move to one that does.
  if (firstOwed && !couriers.some((c) => c.courier === courier && c.owedCount > 0)) setCourier(firstOwed);

  const expected = parcels.filter((p) => picked.has(p.id)).reduce((sum, p) => sum + p.due, 0);
  const receivedNumber = received === "" ? expected : Number(received);
  const difference = expected - (Number.isFinite(receivedNumber) ? receivedNumber : 0);

  const loadHistory = useCallback(() => {
    adminFetch("/admin/money/settlements?limit=15")
      .then((res) => setHistory(res.items || []))
      .catch(() => setHistory([]));
  }, []);
  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  function toggle(id) {
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function save(event) {
    event.preventDefault();
    setMsg(null);
    if (!picked.size) return setMsg({ bad: true, text: "Tick the parcels this payment is for." });
    if (!Number.isInteger(receivedNumber) || receivedNumber < 0) return setMsg({ bad: true, text: "Enter the amount you received in whole rupees." });
    setBusy(true);
    try {
      await adminFetch("/admin/money/settlements", {
        method: "POST",
        body: JSON.stringify({ courier, date, received: receivedNumber, account, reference, orderIds: [...picked] }),
      });
      setMsg({ bad: false, text: `Saved: ${formatMoney(receivedNumber)} from ${courier} for ${picked.size} parcel${picked.size === 1 ? "" : "s"}.` });
      setReference("");
      onChanged?.();
      loadHistory();
    } catch (error) {
      setMsg({ bad: true, text: error.message });
    } finally {
      setBusy(false);
    }
  }

  async function undo(item) {
    const ok = await confirmAction({
      title: "Undo this courier payment?",
      detail: `${item.courier} · ${formatMoney(item.received)} · ${niceDate(item.date)}`,
      content: "Its parcels will show as unpaid again.",
      okText: "Undo payment",
      tone: "warning",
    });
    if (!ok) return;
    try {
      await adminFetch(`/admin/money/settlements/${item.id}`, { method: "DELETE" });
      notify.success("Payment undone");
      onChanged?.();
      loadHistory();
    } catch (error) {
      showAlert({ title: "Could not undo the payment", content: error.message });
    }
  }

  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader title="Record a courier payment" description="When TCS, PostEx or a rider sends money, tick the parcels it covers." />
        <div className="p-3 sm:p-4">
          {!couriers.some((c) => c.owedCount > 0) ? (
            <p className="rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
              Nothing is waiting: no courier holds money for delivered parcels right now.
            </p>
          ) : (
            <form onSubmit={save} noValidate className="grid gap-3">
              <div className="flex flex-wrap gap-1.5">
                {couriers
                  .filter((c) => c.owedCount > 0)
                  .map((c) => (
                    <button
                      key={c.courier}
                      type="button"
                      onClick={() => setCourier(c.courier)}
                      className={cn(
                        "h-10 rounded-full border px-3.5 text-sm font-semibold transition",
                        c.courier === courier ? "border-indigo-300 bg-indigo-50 text-indigo-700" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      )}
                    >
                      {c.courier} · {formatMoney(c.owed)}
                    </button>
                  ))}
              </div>

              <div className="overflow-hidden rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setPicked(picked.size === parcels.length ? new Set() : new Set(parcels.map((p) => p.id)))}
                  className="flex w-full items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
                >
                  {picked.size === parcels.length ? <CheckSquare size={16} aria-hidden="true" /> : <Square size={16} aria-hidden="true" />}
                  {picked.size} of {parcels.length} parcels ticked
                </button>
                <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                  {parcels.map((p) => (
                    <li key={p.id}>
                      <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-slate-50">
                        <input type="checkbox" className="h-5 w-5 rounded border-slate-300 text-indigo-600" checked={picked.has(p.id)} onChange={() => toggle(p.id)} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-slate-900">
                            {p.orderNumber} <span className="font-normal text-slate-500">· {p.name}{p.city ? `, ${p.city}` : ""}</span>
                          </span>
                          <span className="block text-xs text-slate-500">
                            Delivered {niceDate(p.deliveredOn)}
                            {p.trackingNumber ? ` · ${p.trackingNumber}` : ""}
                            {p.days >= 7 ? <span className="font-semibold text-rose-600"> · {p.days} days waiting</span> : null}
                          </span>
                        </span>
                        <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">{formatMoney(p.due)}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <AdminField label="Amount received">
                  <AdminInput inputMode="numeric" value={received} placeholder={String(expected)} onChange={(e) => setReceived(e.target.value.replace(/[^\d]/g, ""))} />
                </AdminField>
                <AdminField label="Date received">
                  <AdminInput type="date" value={date} max={pkToday()} onChange={(e) => setDate(e.target.value)} />
                </AdminField>
                <AdminField label="Into account">
                  <AdminSelect value={account} onChange={(e) => setAccount(e.target.value)}>
                    {ACCOUNTS.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </AdminSelect>
                </AdminField>
                <AdminField label="Reference (optional)">
                  <AdminInput value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Bank TRX / slip no." />
                </AdminField>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-sm">
                <p>
                  <span className="block text-xs text-slate-500">Expected</span>
                  <b className="tabular-nums">{formatMoney(expected)}</b>
                </p>
                <p>
                  <span className="block text-xs text-slate-500">Received</span>
                  <b className="tabular-nums">{formatMoney(Number.isFinite(receivedNumber) ? receivedNumber : 0)}</b>
                </p>
                <p>
                  <span className="block text-xs text-slate-500">{difference >= 0 ? "Courier kept" : "Extra received"}</span>
                  <b className={cn("tabular-nums", difference > 0 ? "text-amber-700" : difference < 0 ? "text-emerald-700" : "")}>{formatMoney(Math.abs(difference))}</b>
                </p>
              </div>

              {msg ? <p className={cn("text-sm font-semibold", msg.bad ? "text-rose-600" : "text-emerald-700")}>{msg.text}</p> : null}
              <AdminButton type="submit" disabled={busy || !picked.size} className="sm:w-fit">
                {busy ? "Saving…" : `Save payment from ${courier}`}
              </AdminButton>
            </form>
          )}
          {msg && !couriers.some((c) => c.owedCount > 0) ? <p className="mt-2 text-sm font-semibold text-emerald-700">{msg.text}</p> : null}
        </div>
      </Card>

      <Card>
        <CardHeader title="Past courier payments" description="Typed one by mistake? Undo it and its parcels show as unpaid again." />
        {history === null ? (
          <p className="p-4 text-sm text-slate-500">Loading…</p>
        ) : !history.length ? (
          <p className="p-4 text-sm text-slate-500">No courier payments recorded yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {history.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-3 sm:px-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900">
                    {item.courier} · {formatMoney(item.received)}{" "}
                    <span className="font-normal text-slate-500">
                      into {ACCOUNT_LABEL[item.account] || item.account} · {niceDate(item.date)}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {item.orders.length} parcel{item.orders.length === 1 ? "" : "s"}: {item.orders.map((o) => o.orderNumber).join(", ")}
                    {item.reference ? ` · Ref ${item.reference}` : ""}
                  </p>
                </div>
                {item.difference > 0 ? <Badge tone="amber">Kept {formatMoney(item.difference)}</Badge> : item.difference < 0 ? <Badge tone="green">Extra {formatMoney(-item.difference)}</Badge> : <Badge tone="green">Full amount</Badge>}
                <AdminButton type="button" variant="ghost" onClick={() => undo(item)} aria-label={`Undo ${item.courier} payment`}>
                  <Undo2 size={15} aria-hidden="true" /> Undo
                </AdminButton>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
