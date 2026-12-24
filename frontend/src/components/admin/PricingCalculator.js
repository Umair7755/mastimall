"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Megaphone,
  Settings2,
  Sparkles,
  TrendingDown,
} from "@/components/icons";
import { adminFetch, formatMoney } from "@/lib/admin";
import { calculatePricing, DEFAULT_INBOUND_COST, DEFAULT_PRICING_SETTINGS } from "@/lib/pricingMath";

const rs = (value) => formatMoney(Math.round(Number(value) || 0));
// Round the size of the amount, so a loss of 33.50 shows as 34 everywhere.
const rsSigned = (value) => {
  const n = Number(value) || 0;
  return n < 0 ? `− ${formatMoney(Math.round(-n))}` : formatMoney(Math.round(n));
};

/** The price the customer is charged: the sale price when one is set and lower. */
export function effectiveSellingPrice(price, salePrice) {
  const p = Number(price) || 0;
  const s = Number(salePrice) || 0;
  return s > 0 && s < p ? s : p;
}

/** Form fields for the calculator, read from a saved product. */
export function pricingFormFields(pricing) {
  const p = pricing || {};
  const str = (value) => (value === null || value === undefined ? "" : String(value));
  return {
    buyingPrice: str(p.buyingPrice),
    inboundCost: str(p.inboundCost),
    isAdvertised: Boolean(p.isAdvertised),
    adCostOverride: str(p.adCostOverride),
    profitTarget: str(p.profitTarget),
  };
}

/** What the product form sends to the server, or undefined when nothing was entered. */
export function pricingPayload(form, hadPricing) {
  const n = (value) => (value === "" || value === null || value === undefined ? null : Number(value));
  if (form.buyingPrice === "" && !hadPricing) return undefined;
  return {
    buyingPrice: n(form.buyingPrice),
    inboundCost: n(form.inboundCost),
    isAdvertised: Boolean(form.isAdvertised),
    adCostOverride: n(form.adCostOverride),
    profitTarget: n(form.profitTarget),
  };
}

const TONES = {
  good: {
    box: "border-emerald-200 bg-gradient-to-br from-emerald-50 to-white",
    text: "text-emerald-700",
    chip: "bg-emerald-600 text-white",
    Icon: CheckCircle2,
    label: "Good price",
  },
  low: {
    box: "border-amber-200 bg-gradient-to-br from-amber-50 to-white",
    text: "text-amber-700",
    chip: "bg-amber-500 text-white",
    Icon: AlertTriangle,
    label: "Below target",
  },
  loss: {
    box: "border-rose-200 bg-gradient-to-br from-rose-50 to-white",
    text: "text-rose-700",
    chip: "bg-rose-600 text-white",
    Icon: TrendingDown,
    label: "Losing money",
  },
};

function MoneyInput({ label, hint, value, onChange, placeholder }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      <div className="flex h-10 items-center rounded-lg border border-slate-200 bg-white focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100">
        <span className="pl-3 pr-1 text-xs font-semibold text-slate-400">Rs</span>
        <input
          type="number"
          inputMode="numeric"
          min="0"
          step="any"
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          className="h-full w-full min-w-0 rounded-r-lg bg-transparent pr-3 text-sm text-slate-900 outline-none placeholder:text-slate-400"
        />
      </div>
      {hint ? <span className="mt-1 block text-[11px] text-slate-400">{hint}</span> : null}
    </label>
  );
}

function Stat({ label, value, note, children }) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-0.5 text-lg font-bold tabular-nums text-slate-900">{value}</p>
      {note ? <p className="text-[11px] leading-snug text-slate-500">{note}</p> : null}
      {children}
    </div>
  );
}

function Row({ label, value, strong, muted }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-1.5 ${strong ? "border-t border-slate-200 font-semibold text-slate-900" : ""}`}>
      <span className={muted ? "text-slate-400" : "text-slate-600"}>{label}</span>
      <span className="shrink-0 tabular-nums">{value}</span>
    </div>
  );
}

export function PricingCalculator({ form, setField }) {
  const [settings, setSettings] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [showWorking, setShowWorking] = useState(false);

  useEffect(() => {
    let alive = true;
    adminFetch("/admin/settings/pricing")
      .then((data) => {
        if (alive) setSettings(data.settings);
      })
      .catch((err) => {
        if (alive) setLoadError(err.message || "Could not load cost settings.");
      });
    return () => {
      alive = false;
    };
  }, []);

  const s = settings || DEFAULT_PRICING_SETTINGS;
  const onSale = Number(form.salePrice) > 0 && Number(form.salePrice) < Number(form.price);
  const sellingPrice = effectiveSellingPrice(form.price, form.salePrice);

  const result = useMemo(
    () =>
      calculatePricing(
        {
          buyingPrice: form.buyingPrice,
          inboundCost: form.inboundCost,
          isAdvertised: form.isAdvertised,
          adCostOverride: form.adCostOverride,
          profitTarget: form.profitTarget,
          sellingPrice,
        },
        s
      ),
    [form.buyingPrice, form.inboundCost, form.isAdvertised, form.adCostOverride, form.profitTarget, sellingPrice, s]
  );

  const tone = result.ok && result.status ? TONES[result.status] : null;
  const suggestedIsCurrent = result.ok && Math.round(sellingPrice) === result.suggestedPrice;

  function useSuggested() {
    if (!result.ok) return;
    setField(onSale ? "salePrice" : "price", String(result.suggestedPrice));
  }

  const returnPct = Math.round(s.returnRate * 1000) / 10;
  const taxPct = Math.round((s.taxRate || 0) * 1000) / 10;

  return (
    <section className="col-span-2 overflow-hidden rounded-2xl border border-indigo-100 bg-gradient-to-b from-indigo-50/70 via-white to-white">
      <header className="flex items-center justify-between gap-3 px-3 pt-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Calculator className="size-[18px]" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900">Profit calculator</p>
            <p className="truncate text-xs text-slate-500">
              Courier, packing, {returnPct}% returns, ads{s.taxRate > 0 ? ` and ${taxPct}% govt tax` : ""} included
            </p>
          </div>
        </div>
        <Link
          href="/admin/pricing"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-50"
        >
          <Settings2 className="size-3.5" />
          <span className="hidden sm:inline">Cost settings</span>
          <span className="sm:hidden">Costs</span>
        </Link>
      </header>

      <div className="grid grid-cols-2 gap-3 p-3 sm:grid-cols-3 sm:p-4">
        <MoneyInput
          label="Buying price"
          hint="What you pay per piece"
          value={form.buyingPrice}
          placeholder="e.g. 1000"
          onChange={(value) => setField("buyingPrice", value)}
        />
        <MoneyInput
          label="Inbound cost"
          hint="Bringing it to the store, per piece"
          value={form.inboundCost}
          placeholder={String(DEFAULT_INBOUND_COST)}
          onChange={(value) => setField("inboundCost", value)}
        />
        <MoneyInput
          label="Profit target"
          hint="Per delivered order"
          value={form.profitTarget}
          placeholder={String(s.defaultProfitTarget)}
          onChange={(value) => setField("profitTarget", value)}
        />

        <div className="col-span-2 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:col-span-3">
          <button
            type="button"
            role="switch"
            aria-checked={form.isAdvertised}
            onClick={() => setField("isAdvertised", !form.isAdvertised)}
            className="flex min-w-0 flex-1 items-center gap-3 text-left"
          >
            <span
              className={`relative h-6 w-11 shrink-0 rounded-full transition ${form.isAdvertised ? "bg-indigo-600" : "bg-slate-300"}`}
            >
              <span
                className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${form.isAdvertised ? "left-[22px]" : "left-0.5"}`}
              />
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <Megaphone className="size-4 text-indigo-500" />
                Running ads for this product
              </span>
              <span className="block text-xs text-slate-500">
                {form.isAdvertised
                  ? `Ad cost ${rs(s.adCostPerOrder)} per order`
                  : `Shared ad cost ${rs(s.organicAdShare)} per order`}
              </span>
            </span>
          </button>
          <div className="w-full sm:w-40">
            <MoneyInput
              label="Ad cost (optional)"
              value={form.adCostOverride}
              placeholder={String(form.isAdvertised ? s.adCostPerOrder : s.organicAdShare)}
              onChange={(value) => setField("adCostOverride", value)}
            />
          </div>
        </div>
      </div>

      <div className="px-3 pb-3 sm:px-4 sm:pb-4">
        {loadError ? (
          <p className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
            {loadError} Using the default costs for now.
          </p>
        ) : null}

        {!result.ok ? (
          <div className="flex items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-white/70 p-4 text-sm text-slate-500">
            <Sparkles className="size-5 shrink-0 text-indigo-400" />
            {result.reason === "settings"
              ? result.error
              : "Enter the buying price to see your profit, break-even and the best price."}
          </div>
        ) : (
          <div className="grid gap-3">
            {tone ? (
              <div className={`rounded-xl border p-3 sm:p-4 ${tone.box}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${tone.chip}`}>
                    <tone.Icon className="size-3.5" />
                    {tone.label}
                  </span>
                  <span className="text-xs text-slate-500">
                    at {onSale ? "sale price" : "price"} {rs(sellingPrice)} + {rs(s.shippingChargedToCustomer)} delivery
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-end gap-x-4 gap-y-1">
                  <p className={`text-3xl font-bold tabular-nums ${tone.text}`}>{rsSigned(result.profit)}</p>
                  <p className="pb-1 text-sm text-slate-600">
                    profit per delivered order · <span className="font-semibold">{result.margin.toFixed(1)}%</span> margin
                  </p>
                </div>
                <p className={`mt-1 text-sm ${tone.text}`}>
                  {result.status === "loss"
                    ? `This price loses ${rs(result.lossAmount)} on every delivered order.`
                    : result.status === "low"
                      ? `${rs(result.profitTarget - result.profit)} short of your ${rs(result.profitTarget)} target.`
                      : `Meets your ${rs(result.profitTarget)} profit target.`}
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-500">
                Enter a price above to see the profit at that price.
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="col-span-2 min-w-0 rounded-xl border border-indigo-200 bg-indigo-600 p-3 text-white shadow-sm sm:col-span-1">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-100">Suggested price</p>
                <p className="mt-0.5 text-2xl font-bold tabular-nums">{rs(result.suggestedPrice)}</p>
                <p className="text-[11px] text-indigo-100">Break-even + {rs(result.profitTarget)} profit</p>
                <button
                  type="button"
                  onClick={useSuggested}
                  disabled={suggestedIsCurrent}
                  className="mt-2 w-full rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50 disabled:cursor-default disabled:opacity-70"
                >
                  {suggestedIsCurrent ? "Using this price" : onSale ? "Use as sale price" : "Use this price"}
                </button>
              </div>
              <Stat
                label="Break-even"
                value={rs(result.breakEvenPrice)}
                note="Lowest price with no loss"
              />
              <Stat
                label="Max ad spend"
                value={result.maxAdCostPerOrder == null ? "—" : rsSigned(result.maxAdCostPerOrder)}
                note={result.maxAdCostPerOrder == null ? "Enter a price first" : "Per order before you lose money"}
              />
            </div>

            <button
              type="button"
              onClick={() => setShowWorking((value) => !value)}
              className="flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-50 hover:text-slate-700"
              aria-expanded={showWorking}
            >
              How is this calculated?
              <ChevronDown className={`size-4 transition ${showWorking ? "rotate-180" : ""}`} />
            </button>

            {showWorking ? (
              <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
                <p className="mb-2 text-xs text-slate-500">
                  With {returnPct}% returns, each delivered order also pays for {(result.k * 100).toFixed(1)}% of a returned one.
                </p>
                <Row label="Buying price" value={rs(result.buyingPrice)} />
                <Row label="Inbound cost" value={rs(result.inboundCost)} />
                <Row label={`Courier ${rs(s.courierFee)} incl. returns`} value={rs(result.courierPerDelivered)} />
                <Row label={`Packaging ${rs(s.packagingCost)} incl. returns`} value={rs(result.packagingPerDelivered)} />
                {s.returnFee > 0 ? (
                  <Row label={`Return fee ${rs(s.returnFee)} share`} value={rs(result.returnFeePerDelivered)} />
                ) : null}
                <Row label="Base cost" value={rs(result.baseCost)} strong />
                <Row
                  label={`Ads ${rs(result.adCost)} incl. returns${result.adSource === "override" ? " (your amount)" : ""}`}
                  value={rs(result.adCostPerDelivered)}
                />
                <Row label="Total cost per delivered order" value={rs(result.totalCost)} strong />
                <Row label="Delivery charged to customer" value={`− ${rs(s.shippingChargedToCustomer)}`} muted />
                {result.taxRate > 0 ? (
                  <Row label={`Break-even price (covers ${taxPct}% govt tax)`} value={rs(result.breakEvenPrice)} strong />
                ) : (
                  <Row label="Break-even price" value={rs(result.breakEvenPrice)} strong />
                )}
                {result.customerPays != null ? (
                  <>
                    <Row label="Customer pays (price + delivery)" value={rs(result.customerPays)} />
                    {result.taxAmount > 0 ? (
                      <Row label={`Govt tax ${taxPct}%`} value={`− ${rs(result.taxAmount)}`} muted />
                    ) : null}
                    <Row label="Total cost per delivered order" value={`− ${rs(result.totalCost)}`} muted />
                    <Row label="Profit" value={rsSigned(result.profit)} strong />
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}
