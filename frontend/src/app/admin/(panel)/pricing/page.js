"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Calculator, CheckCircle2, Megaphone, Package, RotateCcw, Truck } from "@/components/icons";
import { AdminButton, Card, CardHeader, PageHeader } from "@/components/admin/ui";
import { adminFetch, formatMoney } from "@/lib/admin";
import { calculatePricing, DEFAULT_PRICING_SETTINGS, pricingSettingsError } from "@/lib/pricingMath";

/** Settings as text fields; the return rate is shown as a percent. */
function toForm(settings) {
  const s = { ...DEFAULT_PRICING_SETTINGS, ...(settings || {}) };
  return {
    packagingCost: String(s.packagingCost),
    courierFee: String(s.courierFee),
    shippingChargedToCustomer: String(s.shippingChargedToCustomer),
    returnFee: String(s.returnFee),
    returnRatePct: String(Math.round(s.returnRate * 10000) / 100),
    taxRatePct: String(Math.round(s.taxRate * 10000) / 100),
    adCostPerOrder: String(s.adCostPerOrder),
    organicAdShare: String(s.organicAdShare),
    defaultProfitTarget: String(s.defaultProfitTarget),
    roundingStep: Boolean(s.roundingStep),
  };
}

function fromForm(form) {
  const n = (value) => (value === "" ? NaN : Number(value));
  return {
    packagingCost: n(form.packagingCost),
    courierFee: n(form.courierFee),
    shippingChargedToCustomer: n(form.shippingChargedToCustomer),
    returnFee: n(form.returnFee),
    returnRate: n(form.returnRatePct) / 100,
    taxRate: n(form.taxRatePct) / 100,
    adCostPerOrder: n(form.adCostPerOrder),
    organicAdShare: n(form.organicAdShare),
    defaultProfitTarget: n(form.defaultProfitTarget),
    roundingStep: form.roundingStep,
    currency: "PKR",
  };
}

function Field({ label, hint, suffix = "Rs", value, onChange, step = "1" }) {
  const prefix = suffix === "Rs";
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      <div className="flex h-10 items-center rounded-lg border border-slate-200 bg-white focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100">
        {prefix ? <span className="pl-3 pr-1 text-xs font-semibold text-slate-400">Rs</span> : null}
        <input
          type="number"
          inputMode="decimal"
          min="0"
          step={step}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={`h-full w-full min-w-0 bg-transparent text-sm text-slate-900 outline-none ${prefix ? "pr-3" : "pl-3"}`}
          required
        />
        {!prefix ? <span className="pl-1 pr-3 text-xs font-semibold text-slate-400">{suffix}</span> : null}
      </div>
      {hint ? <span className="mt-1 block text-xs text-slate-400">{hint}</span> : null}
    </label>
  );
}

function Group({ icon: Icon, title, description, children }) {
  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <Icon className="size-4 text-indigo-500" />
            {title}
          </span>
        }
        description={description}
      />
      <div className="grid grid-cols-2 gap-3 p-3 sm:p-4">{children}</div>
    </Card>
  );
}

function ExampleRow({ label, result }) {
  if (!result.ok) return null;
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-white/80 px-3 py-2">
      <span className="text-sm text-slate-600">{label}</span>
      <span className="text-right">
        <span className="block text-sm font-bold tabular-nums text-slate-900">{formatMoney(result.suggestedPrice)}</span>
        <span className="block text-[11px] text-slate-500">break-even {formatMoney(Math.round(result.breakEvenPrice))}</span>
      </span>
    </div>
  );
}

export default function PricingSettingsPage() {
  const [form, setForm] = useState(null);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [pending, setPending] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    adminFetch("/admin/settings/pricing")
      .then((data) => {
        if (alive) setForm(toForm(data.settings));
      })
      .catch((err) => {
        if (alive) setError(err.message);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    adminFetch("/admin/pricing/summary")
      .then((data) => {
        if (alive) setSummary(data);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [tick]);

  const settings = form ? fromForm(form) : null;
  const problem = settings ? pricingSettingsError(settings) : null;

  const example =
    settings && !problem
      ? {
          organic: calculatePricing({ buyingPrice: 1000, inboundCost: 300 }, settings),
          ads: calculatePricing({ buyingPrice: 1000, inboundCost: 300, isAdvertised: true }, settings),
        }
      : null;

  function set(key, value) {
    setSaved("");
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (pending || problem) return;
    setPending(true);
    setError("");
    try {
      const data = await adminFetch("/admin/settings/pricing", {
        method: "PUT",
        body: JSON.stringify(settings),
      });
      setForm(toForm(data.settings));
      setSaved("Saved. Every product's profit now uses these costs.");
      setTick((value) => value + 1);
    } catch (err) {
      setError(err.message || "Could not save.");
    } finally {
      setPending(false);
    }
  }

  if (!form) {
    return (
      <div>
        <PageHeader title="Pricing" description="Costs used by the profit calculator on every product." />
        <p className="text-sm text-slate-500">{error || "Loading…"}</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <PageHeader
        title="Pricing"
        description="Costs used by the profit calculator on every product. Change them here when the courier or ad costs change."
        actions={
          <AdminButton type="button" variant="secondary" onClick={() => setForm(toForm(DEFAULT_PRICING_SETTINGS))}>
            <RotateCcw className="size-4" />
            Defaults
          </AdminButton>
        }
      />

      {summary && summary.belowTarget > 0 ? (
        <Link
          href="/admin/products"
          className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 hover:bg-amber-100"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>
            <span className="font-semibold">
              {summary.belowTarget} of {summary.costed} costed products are below their profit target
            </span>
            {summary.losing ? `, ${summary.losing} losing money` : ""}. Open products to fix their prices.
          </span>
        </Link>
      ) : summary && summary.costed > 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          <CheckCircle2 className="size-4 shrink-0" />
          All {summary.costed} costed products meet their profit target.
        </div>
      ) : null}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <Group icon={Truck} title="Delivery" description="What the courier charges you, and what the customer pays for delivery.">
            <Field label="Courier fee" hint="You pay per parcel" value={form.courierFee} onChange={(v) => set("courierFee", v)} />
            <Field
              label="Delivery charged"
              hint="Customer pays at checkout"
              value={form.shippingChargedToCustomer}
              onChange={(v) => set("shippingChargedToCustomer", v)}
            />
          </Group>

          <Group icon={RotateCcw} title="Returns" description="Returned parcels still cost courier and packing. Delivered orders pay for them.">
            <Field
              label="Return rate"
              suffix="%"
              step="0.1"
              hint="Out of every 100 orders"
              value={form.returnRatePct}
              onChange={(v) => set("returnRatePct", v)}
            />
            <Field label="Return fee" hint="Extra per returned parcel" value={form.returnFee} onChange={(v) => set("returnFee", v)} />
          </Group>

          <Group icon={Package} title="Packing and tax" description="Box, tape and filler for one parcel, and the govt tax on each sale.">
            <Field label="Packaging cost" value={form.packagingCost} onChange={(v) => set("packagingCost", v)} />
            <Field
              label="Govt tax"
              suffix="%"
              step="0.1"
              hint="Of price + delivery, per delivered order"
              value={form.taxRatePct}
              onChange={(v) => set("taxRatePct", v)}
            />
          </Group>

          <Group icon={Megaphone} title="Ads and profit" description="Ad cost for one order, and the profit you want from each delivered order.">
            <Field label="Ad cost (ads on)" hint="Products you advertise" value={form.adCostPerOrder} onChange={(v) => set("adCostPerOrder", v)} />
            <Field label="Shared ad cost" hint="Products without their own ads" value={form.organicAdShare} onChange={(v) => set("organicAdShare", v)} />
            <Field
              label="Profit target"
              hint="Default for every product"
              value={form.defaultProfitTarget}
              onChange={(v) => set("defaultProfitTarget", v)}
            />
            <button
              type="button"
              role="switch"
              aria-checked={form.roundingStep}
              onClick={() => set("roundingStep", !form.roundingStep)}
              className="flex items-center gap-3 self-end rounded-lg border border-slate-200 px-3 py-2 text-left"
            >
              <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${form.roundingStep ? "bg-indigo-600" : "bg-slate-300"}`}>
                <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${form.roundingStep ? "left-[22px]" : "left-0.5"}`} />
              </span>
              <span className="min-w-0 text-sm font-semibold text-slate-800">
                End prices in 99
                <span className="block text-xs font-normal text-slate-500">e.g. 2,299</span>
              </span>
            </button>
          </Group>
        </div>

        <div className="grid content-start gap-4 lg:sticky lg:top-4">
          <Card className="overflow-hidden bg-gradient-to-br from-indigo-50 to-white">
            <div className="flex items-center gap-2.5 px-3 pt-3 sm:px-4">
              <span className="grid size-8 place-items-center rounded-lg bg-indigo-600 text-white">
                <Calculator className="size-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900">Example</p>
                <p className="text-xs text-slate-500">A product you buy for Rs 1,000 (+ Rs 300 inbound)</p>
              </div>
            </div>
            <div className="grid gap-2 p-3 sm:p-4">
              {problem ? (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{problem}</p>
              ) : example ? (
                <>
                  <ExampleRow label="Without ads" result={example.organic} />
                  <ExampleRow label="With ads" result={example.ads} />
                  <p className="text-[11px] text-slate-500">Suggested price with these costs. Updates as you type.</p>
                </>
              ) : null}
            </div>
          </Card>

          {error ? <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}
          {saved ? <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{saved}</p> : null}
          <AdminButton type="submit" disabled={pending || Boolean(problem)} className="w-full">
            {pending ? "Saving…" : "Save costs"}
          </AdminButton>
        </div>
      </div>
    </form>
  );
}
