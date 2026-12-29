"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, FileText, MapPin, RefreshCw, RotateCcw, Truck } from "@/components/icons";
import { AdminButton, AdminSelect, Badge, Card, CardHeader, PageHeader } from "@/components/admin/ui";
import { adminFetch, formatMoney } from "@/lib/admin";
import { openPostexPdf, phaseTone } from "@/lib/postex";
import { cn } from "@/lib/cn";

const WAITING = ["unbooked", "booked"];

function ParcelRow({ row, tick, onTick }) {
  const { parcel } = row;
  return (
    <li className="flex items-start gap-3 px-3 py-3 sm:px-4" data-parcel={row.orderNumber}>
      {onTick ? (
        <input type="checkbox" checked={tick} onChange={onTick} aria-label={`Pick ${row.orderNumber}`} className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-indigo-600" />
      ) : null}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link href={`/admin/orders?q=${encodeURIComponent(row.orderNumber)}`} className="text-sm font-semibold text-indigo-700 hover:underline">
            {row.orderNumber}
          </Link>
          {parcel.label ? (
            <Badge tone={phaseTone(parcel.phase)}>
              <span className="normal-case">{parcel.label}</span>
            </Badge>
          ) : null}
        </div>
        <p className="mt-0.5 break-words text-sm text-slate-600">{[row.name, row.city, row.trackingNumber].filter(Boolean).join(" · ")}</p>
        {parcel.problem ? <p className="mt-1 text-sm text-amber-800">{parcel.problem}</p> : null}
      </div>
      {parcel.cash != null ? <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">{formatMoney(parcel.cash)}</span> : null}
    </li>
  );
}

function ParcelCard({ title, description, rows, empty, action, ticks, onTick }) {
  return (
    <Card className="mb-4">
      <CardHeader title={`${title} (${rows.length})`} description={description} />
      {action}
      {rows.length ? (
        <ul className="divide-y divide-slate-100">
          {rows.map((row) => (
            <ParcelRow key={row.id} row={row} tick={ticks?.has(row.id)} onTick={onTick ? () => onTick(row.id) : null} />
          ))}
        </ul>
      ) : (
        <p className="px-4 py-6 text-center text-sm text-slate-500">{empty}</p>
      )}
    </Card>
  );
}

function AddressPick({ icon: Icon, label, value, fallback, rows, disabled, onChange, hint }) {
  const standard = rows.find((row) => row.isDefault);
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
        <Icon size={14} aria-hidden="true" /> {label}
      </span>
      <AdminSelect value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} aria-label={label}>
        <option value="">{standard ? `Default: ${standard.address}` : fallback}</option>
        {rows
          .filter((row) => !row.isDefault || row.code === value)
          .map((row) => (
            <option key={row.code} value={row.code}>
              {[row.city, row.address].filter(Boolean).join(" · ")}
            </option>
          ))}
      </AdminSelect>
      {hint ? <span className="mt-1.5 block text-xs text-slate-500">{hint}</span> : null}
    </label>
  );
}

export default function AdminPostexPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");
  const [ticks, setTicks] = useState(() => new Set());

  const load = useCallback(() => adminFetch("/admin/postex").then(setData), []);

  const sync = useCallback(async () => {
    const { result } = await adminFetch("/admin/postex/sync", { method: "POST" });
    await load();
    return result;
  }, [load]);

  // Show what we know at once, then ask PostEx for news.
  useEffect(() => {
    adminFetch("/admin/postex")
      .then((res) => {
        setData(res);
        return res.connected ? sync() : null;
      })
      .catch((err) => setError(err.message));
  }, [sync]);

  async function run(name, work) {
    setBusy(name);
    setError("");
    setMessage("");
    try {
      const text = await work();
      if (typeof text === "string") setMessage(text);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  }

  const checkAll = () =>
    run("sync", async () => {
      const result = await sync();
      if (result.failed) throw new Error(`${result.failed} parcel${result.failed === 1 ? "" : "s"} could not be checked. ${result.error}`);
      return "All parcels are up to date.";
    });

  const saveAddress = (body) =>
    run("address", async () => {
      await adminFetch("/admin/postex/settings", { method: "PUT", body: JSON.stringify(body) });
      await load();
      return "Address saved. New bookings will use it.";
    });

  function toggle(id) {
    setTicks((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  const parcels = data?.parcels || [];
  const problems = parcels.filter((row) => row.parcel.problem);
  const calm = parcels.filter((row) => !row.parcel.problem);
  const waiting = calm.filter((row) => WAITING.includes(row.parcel.phase));
  const moving = calm.filter((row) => !WAITING.includes(row.parcel.phase));
  const picked = waiting.filter((row) => ticks.has(row.id)).map((row) => row.id);
  const allTicked = waiting.length > 0 && picked.length === waiting.length;

  return (
    <div>
      <PageHeader
        title="PostEx"
        description="Parcels with PostEx. Their status is checked every 15 minutes, and orders move to shipped, delivered or returned by themselves."
        actions={
          data?.configured ? (
            <AdminButton type="button" variant="secondary" onClick={checkAll} disabled={Boolean(busy)}>
              <RefreshCw size={16} aria-hidden="true" className={busy === "sync" ? "animate-spin" : undefined} /> Check all now
            </AdminButton>
          ) : null
        }
      />

      {error ? <p role="alert" className="mb-3 text-sm text-rose-600">{error}</p> : null}
      {message ? <p role="status" className="mb-3 text-sm text-emerald-700">{message}</p> : null}
      {!data && !error ? <p className="text-sm text-slate-500">Loading…</p> : null}

      {data ? (
        <>
          <Card className="mb-4 p-4" >
            <div data-postex-connection={data.connected ? "on" : "off"}>
              <p className={cn("flex items-center gap-2 text-sm font-semibold", data.connected ? "text-emerald-700" : "text-amber-800")}>
                {data.connected ? <CheckCircle2 size={18} aria-hidden="true" /> : <AlertTriangle size={18} aria-hidden="true" />}
                {data.connected ? "Connected to PostEx" : data.configured ? "PostEx is not answering" : "PostEx is not connected yet"}
              </p>
              {!data.configured ? (
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-600">
                  <li>Log in to the PostEx merchant portal and copy your API token. If you cannot find it, ask support@postex.pk for it.</li>
                  <li>Add it to the backend settings on your host as POSTEX_API_TOKEN, then restart the backend.</li>
                </ol>
              ) : data.error ? (
                <p className="mt-1 text-sm text-slate-600">{data.error}</p>
              ) : null}
              {data.connected ? (
                <div className="mt-3 grid gap-3 lg:grid-cols-2">
                  <AddressPick
                    icon={MapPin}
                    label="PostEx collects from"
                    value={data.settings.pickupAddressCode}
                    fallback="Default address on your PostEx account"
                    rows={data.addresses.filter((row) => !row.isReturn)}
                    disabled={busy === "address"}
                    onChange={(code) => saveAddress({ pickupAddressCode: code })}
                  />
                  <AddressPick
                    icon={RotateCcw}
                    label="Returns go to"
                    value={data.settings.returnAddressCode}
                    fallback="Default address on your PostEx account"
                    rows={data.addresses.filter((row) => row.isReturn)}
                    disabled={busy === "address"}
                    onChange={(code) => saveAddress({ returnAddressCode: code })}
                    hint="To use another address, add it as a return address in the PostEx portal. It then shows up here."
                  />
                </div>
              ) : null}
            </div>
          </Card>

          {problems.length ? <ParcelCard title="Needs your attention" description="Open the order to fix it." rows={problems} /> : null}

          <ParcelCard
            title="Waiting for pickup"
            description="Tick parcels to print their labels, or a load sheet for the PostEx rider to sign."
            rows={waiting}
            empty="No parcels waiting. Open an order and press “Book with PostEx”."
            ticks={ticks}
            onTick={toggle}
            action={
              waiting.length ? (
                <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-3 py-2.5 sm:px-4">
                  <label className="mr-auto inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                    <input type="checkbox" checked={allTicked} onChange={() => setTicks(allTicked ? new Set() : new Set(waiting.map((row) => row.id)))} className="h-5 w-5 cursor-pointer accent-indigo-600" />
                    {picked.length ? `${picked.length} picked` : "Pick all"}
                  </label>
                  <AdminButton type="button" variant="secondary" disabled={!picked.length || picked.length > 10 || Boolean(busy)} onClick={() => run("labels", () => openPostexPdf("/admin/postex/labels", picked))}>
                    <FileText size={15} aria-hidden="true" /> Labels
                  </AdminButton>
                  <AdminButton type="button" disabled={!picked.length || Boolean(busy)} onClick={() => run("sheet", () => openPostexPdf("/admin/postex/load-sheet", picked))}>
                    <Truck size={15} aria-hidden="true" /> Load sheet
                  </AdminButton>
                  {picked.length > 10 ? <p className="w-full text-xs text-amber-800">PostEx prints at most 10 labels at a time.</p> : null}
                </div>
              ) : null
            }
          />

          <ParcelCard title="On the way" description="Collected by PostEx and not delivered yet." rows={moving} empty="Nothing on the way right now." />
        </>
      ) : null}
    </div>
  );
}
