"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, Truck } from "@/components/icons";
import { AdminButton, AdminInput, AdminSelect } from "@/components/admin/ui";
import { adminFetch, formatMoney } from "@/lib/admin";
import { cn } from "@/lib/cn";

/** "https://…/track?cn={n}" → link for this tracking number. */
export function trackingLink(couriers, courier, trackingNumber) {
  const template = couriers.find((item) => item.name === courier)?.trackUrl || "";
  if (!template || !trackingNumber) return "";
  return template.includes("{n}") ? template.replace("{n}", encodeURIComponent(trackingNumber)) : template;
}

/**
 * Courier box on an admin order card: which courier took the parcel, its tracking number,
 * and where the COD money is (with courier / paid to us).
 */
export function OrderCourier({ order, couriers, onSaved }) {
  const saved = { courier: order.shipping?.courier || "", tracking: order.shipping?.trackingNumber || "" };
  const [courier, setCourier] = useState(saved.courier);
  const [tracking, setTracking] = useState(saved.tracking);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState(false);

  // Order reloaded from the server with new values: show those.
  const [seen, setSeen] = useState(saved);
  if (seen.courier !== saved.courier || seen.tracking !== saved.tracking) {
    setSeen(saved);
    setCourier(saved.courier);
    setTracking(saved.tracking);
  }

  // Booked with PostEx from here: the booking owns the courier and the number until it is cancelled.
  const locked = Boolean(order.postex?.booked) && !["delivered", "returned", "unassigned", "expired"].includes(order.postex.phase);
  const changed = courier !== saved.courier || tracking.trim() !== saved.tracking;
  const needsCourier = ["shipped", "delivered"].includes(order.status) && !saved.courier;
  const names = couriers.map((item) => item.name);
  const options = saved.courier && !names.includes(saved.courier) ? [...names, saved.courier] : names;
  const link = trackingLink(couriers, saved.courier, saved.tracking);

  async function save() {
    setBusy(true);
    setMsg("");
    try {
      await adminFetch(`/admin/orders/${order.id}`, {
        method: "PATCH",
        body: JSON.stringify({ courier, trackingNumber: tracking.trim() }),
      });
      setMsg("Saved");
      onSaved?.();
    } catch (error) {
      setMsg(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(saved.tracking);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <div
      className={cn(
        "mt-3 rounded-xl border p-2.5",
        needsCourier ? "border-amber-300 bg-amber-50" : "border-slate-200 bg-slate-50/70"
      )}
    >
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1 font-semibold uppercase tracking-wide text-slate-500">
          <Truck size={13} aria-hidden="true" /> Courier
        </span>
        {needsCourier ? <span className="font-semibold text-amber-800">Pick the courier so its payment can be tracked.</span> : null}
        <MoneyState order={order} />
        {locked ? <span className="text-slate-500">Booked with PostEx. Cancel that booking to change the courier.</span> : null}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
        <AdminSelect
          className="sm:w-40"
          aria-label={`Courier for ${order.orderNumber}`}
          value={courier}
          disabled={locked}
          onChange={(event) => setCourier(event.target.value)}
        >
          <option value="">No courier yet</option>
          {options.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </AdminSelect>
        <AdminInput
          className="sm:w-48"
          aria-label={`Tracking number for ${order.orderNumber}`}
          placeholder="Tracking number"
          value={tracking}
          disabled={locked}
          onChange={(event) => setTracking(event.target.value)}
        />
        <AdminButton type="button" className="col-span-2 sm:col-span-1" onClick={save} disabled={busy || !changed}>
          {busy ? "Saving…" : "Save"}
        </AdminButton>
        {saved.tracking ? (
          <div className="col-span-2 flex gap-2 sm:col-span-1">
            <AdminButton type="button" variant="secondary" onClick={copy} aria-label="Copy tracking number">
              {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
              {copied ? "Copied" : "Copy"}
            </AdminButton>
            {link ? (
              <a
                href={link}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
              >
                <ExternalLink size={15} aria-hidden="true" /> Track
              </a>
            ) : null}
          </div>
        ) : null}
        {msg ? <p className={cn("col-span-2 text-xs", msg === "Saved" ? "text-emerald-600" : "text-rose-600")}>{msg}</p> : null}
      </div>
    </div>
  );
}

/** Where the COD money of this parcel is. */
function MoneyState({ order }) {
  if (order.settlement?.batch) {
    return (
      <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">
        ✓ {order.shipping?.courier || "Courier"} paid {formatMoney(order.settlement.expected)} on {order.settlement.date}
      </span>
    );
  }
  if (order.status === "delivered" && order.shipping?.courier) {
    return (
      <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
        Money with {order.shipping.courier}
      </span>
    );
  }
  if (order.status === "shipped" && order.shipping?.courier) {
    return <span className="rounded-full bg-indigo-100 px-2 py-0.5 font-semibold text-indigo-700">On the way with {order.shipping.courier}</span>;
  }
  return null;
}
