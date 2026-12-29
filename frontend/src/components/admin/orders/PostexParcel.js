"use client";

import { useState } from "react";
import { AlertTriangle, FileText, RefreshCw, RotateCcw, Truck, XCircle } from "@/components/icons";
import { AdminButton, AdminField, AdminInput, AdminSelect, Badge } from "@/components/admin/ui";
import { confirmAction } from "@/components/admin/dialogs";
import { adminFetch, formatMoney } from "@/lib/admin";
import { openPostexPdf, phaseTone } from "@/lib/postex";
import { cn } from "@/lib/cn";
import { placedAt } from "./format";

const post = (path, body) => adminFetch(path, { method: "POST", ...(body ? { body: JSON.stringify(body) } : {}) });

function BookForm({ quote, busy, onBook, onClose }) {
  const [city, setCity] = useState(quote.city);
  const [pieces, setPieces] = useState(String(quote.pieces));
  const [parcels, setParcels] = useState("1");
  const [weight, setWeight] = useState(quote.weight ? String(quote.weight) : "");
  const [notes, setNotes] = useState(quote.notes);
  const whole = (value, max) => /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= max;
  const kg = /^\d+(\.\d+)?$/.test(weight) ? Number(weight) : 0;
  const ready = city && kg >= 0.1 && kg <= 100 && whole(pieces, 500) && whole(parcels, 20) && !quote.blocked;

  function submit(event) {
    event.preventDefault();
    if (ready) onBook({ city, codAmount: quote.codAmount, pieces: Number(pieces), parcels: Number(parcels), weight: kg, notes: notes.trim() });
  }

  if (quote.blocked) return <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900" data-postex-blocked>{quote.blocked}</p>;
  return (
    <form onSubmit={submit} className="mt-3 space-y-3 border-t border-slate-100 pt-3" data-postex-form>
      <div className="flex items-baseline justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2">
        <span className="text-sm text-slate-600">Rider collects from customer</span>
        <b className="text-lg tabular-nums text-slate-900" data-postex-cod>{formatMoney(quote.codAmount)}</b>
      </div>
      {quote.pickup ? <p className="text-xs text-slate-500" data-postex-pickup>PostEx collects from: {quote.pickup}{quote.returnTo ? `. Returns go to: ${quote.returnTo}` : ""}</p> : null}
      {quote.warning ? <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">{quote.warning}</p> : null}
      <AdminField label="City (PostEx list)">
        <AdminSelect value={city} onChange={(event) => setCity(event.target.value)}>
          <option value="">Pick the city</option>
          {quote.cities.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </AdminSelect>
      </AdminField>
      {!quote.city ? <p className="text-xs text-amber-800">The customer wrote “{quote.customerCity || "nothing"}”. Pick the closest PostEx city.</p> : null}
      <div className="grid grid-cols-3 gap-3">
        <AdminField label="Weight (kg)">
          <AdminInput inputMode="decimal" placeholder="e.g. 0.5" value={weight} onChange={(event) => setWeight(event.target.value.trim())} data-postex-weight />
        </AdminField>
        <AdminField label="Toys inside">
          <AdminInput inputMode="numeric" value={pieces} onChange={(event) => setPieces(event.target.value.trim())} />
        </AdminField>
        <AdminField label="Boxes">
          <AdminInput inputMode="numeric" value={parcels} onChange={(event) => setParcels(event.target.value.trim())} />
        </AdminField>
      </div>
      <AdminField label="Note for the rider">
        <AdminInput value={notes} maxLength={200} onChange={(event) => setNotes(event.target.value)} />
      </AdminField>
      <div className="flex gap-2">
        <AdminButton type="submit" disabled={busy || !ready} className="flex-1">
          <Truck size={16} aria-hidden="true" /> {busy ? "Booking…" : "Book this parcel"}
        </AdminButton>
        <AdminButton type="button" variant="secondary" onClick={onClose} disabled={busy}>
          Close
        </AdminButton>
      </div>
    </form>
  );
}

function AdviceForm({ busy, onSend }) {
  const [remarks, setRemarks] = useState("");
  const ready = remarks.trim().length >= 3;
  return (
    <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3" data-postex-advice>
      <AdminField label="Tell PostEx what to do">
        <AdminInput value={remarks} maxLength={200} placeholder="e.g. Customer is home after 5 pm" onChange={(event) => setRemarks(event.target.value)} />
      </AdminField>
      <div className="mt-2 flex flex-wrap gap-2">
        <AdminButton type="button" disabled={busy || !ready} onClick={() => onSend("retry", remarks.trim())}>
          Try delivery again
        </AdminButton>
        <AdminButton type="button" variant="secondary" disabled={busy || !ready} onClick={() => onSend("return", remarks.trim())}>
          <RotateCcw size={15} aria-hidden="true" /> Return to us
        </AdminButton>
      </div>
    </div>
  );
}

/** PostEx on one order: book it, follow it, print its label, cancel it, or send advice after a failed attempt. */
export function PostexParcel({ order, onChanged }) {
  const parcel = order.postex || {};
  const [quote, setQuote] = useState(null);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState({ tone: "", text: "" });
  const [advice, setAdvice] = useState(null);

  const base = `/admin/orders/${order.id}/postex`;
  const canBook = !order.shipping?.trackingNumber && ["new", "confirmed", "packed"].includes(order.status);
  if (!parcel.live && !canBook && !parcel.problem) return null;

  /** `reload`: the order changed on the server, or may have (also after an error). */
  async function run(name, work, { reload = true } = {}) {
    setBusy(name);
    setNote({ tone: "", text: "" });
    try {
      const text = await work();
      if (text) setNote({ tone: "good", text });
    } catch (error) {
      setNote({ tone: "bad", text: error.message });
    } finally {
      if (reload) await onChanged?.();
      setBusy("");
    }
  }

  const openForm = () => run("quote", async () => setQuote((await adminFetch(`${base}/quote`)).quote), { reload: false });
  const book = (body) =>
    run("book", async () => {
      const result = await post(`${base}/book`, body);
      setQuote(null);
      return result.recovered
        ? `The earlier booking had gone through. Tracking number ${result.trackingNumber}.`
        : `Booked. Tracking number ${result.trackingNumber}.`;
    });
  const refresh = () => run("refresh", async () => (await post(`${base}/refresh`), "Up to date"));
  const label = () => run("label", () => openPostexPdf("/admin/postex/labels", [order.id]), { reload: false });
  const showAdvice = () => run("advice", async () => setAdvice((await adminFetch(`${base}/advice`)).items), { reload: false });

  async function cancel() {
    const closed = ["unassigned", "expired"].includes(parcel.phase);
    const ok = await confirmAction({
      title: closed ? `Remove the closed booking from ${order.orderNumber}?` : `Cancel the PostEx booking of ${order.orderNumber}?`,
      content: "PostEx will not collect this parcel. The order stays open, so you can book it again or use another courier.",
      okText: closed ? "Remove booking" : "Cancel booking",
      tone: "warning",
    });
    if (ok) run("cancel", async () => (await post(`${base}/cancel`), "Booking cancelled"));
  }

  async function sendAdvice(action, remarks) {
    if (action === "return") {
      const ok = await confirmAction({
        title: "Ask PostEx to return this parcel?",
        content: "The rider will stop trying to deliver it and bring it back to you.",
        okText: "Return it",
        tone: "warning",
      });
      if (!ok) return;
    }
    run("send", async () => {
      await post(`${base}/advice`, { action, remarks });
      setAdvice(null);
      return "Sent to PostEx";
    });
  }

  const events = [...(parcel.events || [])].reverse();
  const paid = parcel.payment;

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4" data-postex>
      <header className="flex flex-wrap items-center gap-2">
        <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Truck size={16} aria-hidden="true" className="text-indigo-500" /> PostEx
        </h3>
        {parcel.label ? (
          <span data-postex-phase={parcel.phase}>
            <Badge tone={phaseTone(parcel.phase)}>
              <span className="normal-case">{parcel.label}</span>
            </Badge>
          </span>
        ) : null}
        {parcel.syncedAt ? <span className="ml-auto text-xs text-slate-400">Checked {placedAt(parcel.syncedAt)}</span> : null}
      </header>

      {parcel.problem ? (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900" data-postex-problem>
          <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0" /> {parcel.problem}
        </p>
      ) : null}

      {canBook && !quote ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <AdminButton type="button" onClick={openForm} disabled={Boolean(busy)}>
            {busy === "quote" ? "Opening…" : "Book with PostEx"}
          </AdminButton>
          <p className="min-w-0 flex-1 text-xs text-slate-500">You check the amount and city first. Nothing is booked until you confirm.</p>
        </div>
      ) : null}
      {canBook && quote ? <BookForm quote={quote} busy={busy === "book"} onBook={book} onClose={() => setQuote(null)} /> : null}

      {parcel.live ? (
        <>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
            <Fact label="Tracking" value={order.shipping.trackingNumber} />
            {parcel.city ? <Fact label="City" value={parcel.city} /> : null}
            {parcel.weight ? <Fact label="Weight" value={`${parcel.weight} kg`} /> : null}
            {parcel.cash != null ? <Fact label="Rider collects" value={formatMoney(parcel.cash)} /> : null}
            {parcel.fee ? <Fact label="PostEx fee + tax" value={formatMoney((parcel.fee || 0) + (parcel.tax || 0))} /> : null}
            {paid ? (
              <Fact
                label="PostEx payment"
                value={paid.settled ? `Paid${paid.settlementDate ? ` ${paid.settlementDate}` : ""}` : "Not paid yet"}
                hint={[paid.upfrontReceipt, paid.reserveReceipt].filter(Boolean).join(", ")}
              />
            ) : null}
          </dl>

          {events.length ? (
            <ol className="mt-3 space-y-2 border-t border-slate-100 pt-3" data-postex-events>
              {events.map((event, index) => (
                <li key={`${events.length - index}-${event.message}`} className="flex items-start gap-2.5 text-sm">
                  <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", index === 0 ? "bg-indigo-500" : "bg-slate-300")} aria-hidden="true" />
                  <span className={cn("min-w-0 flex-1 break-words", index === 0 ? "font-medium text-slate-900" : "text-slate-600")}>{event.message}</span>
                  {event.at ? <span className="shrink-0 text-xs text-slate-400">{placedAt(event.at)}</span> : null}
                </li>
              ))}
            </ol>
          ) : null}

          {parcel.canAdvise ? <AdviceForm busy={busy === "send"} onSend={sendAdvice} /> : null}
          {advice ? (
            <ul className="mt-3 space-y-1 text-sm text-slate-600">
              {advice.length ? advice.map((row, index) => <li key={index}>“{row.remarks}” <span className="text-xs text-slate-400">{[row.by, row.date].filter(Boolean).join(" · ")}</span></li>) : <li>No advice sent yet.</li>}
            </ul>
          ) : null}

          <div className="mt-3 flex flex-wrap gap-2">
            <AdminButton type="button" variant="secondary" onClick={refresh} disabled={Boolean(busy)}>
              <RefreshCw size={15} aria-hidden="true" className={busy === "refresh" ? "animate-spin" : undefined} /> Update now
            </AdminButton>
            <AdminButton type="button" variant="secondary" onClick={label} disabled={Boolean(busy)}>
              <FileText size={15} aria-hidden="true" /> {busy === "label" ? "Opening…" : "Print label"}
            </AdminButton>
            {parcel.canAdvise && !advice ? (
              <AdminButton type="button" variant="ghost" onClick={showAdvice} disabled={Boolean(busy)}>
                Past advice
              </AdminButton>
            ) : null}
            {parcel.canCancel ? (
              <AdminButton type="button" variant="ghost" onClick={cancel} disabled={Boolean(busy)} className="text-rose-600 hover:bg-rose-50">
                <XCircle size={15} aria-hidden="true" /> {["unassigned", "expired"].includes(parcel.phase) ? "Remove booking" : "Cancel booking"}
              </AdminButton>
            ) : null}
          </div>
        </>
      ) : null}

      {note.text ? (
        <p role="status" data-postex-note className={cn("mt-3 text-sm", note.tone === "good" ? "text-emerald-700" : "text-rose-600")}>
          {note.text}
        </p>
      ) : null}
    </section>
  );
}

function Fact({ label, value, hint }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="break-words font-semibold tabular-nums text-slate-900">{value}</dd>
      {hint ? <dd className="break-words text-xs text-slate-400">{hint}</dd> : null}
    </div>
  );
}
