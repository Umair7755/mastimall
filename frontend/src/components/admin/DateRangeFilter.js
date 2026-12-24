"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CalendarDays, Check, ChevronDown, X } from "@/components/icons";
import { cn } from "@/lib/cn";

/* ---------- dates (all in Pakistan time, YYYY-MM-DD) ---------- */

export function pkToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
}

function shiftDay(day, days) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const VALID_DAY = /^\d{4}-\d{2}-\d{2}$/;

export const DATE_PRESETS = [
  { id: "all", label: "All time" },
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7d", label: "Last 7 days" },
  { id: "30d", label: "Last 30 days" },
  { id: "month", label: "This month" },
  { id: "lastMonth", label: "Last month" },
];

/** { preset, from, to } for a preset id. "all" has no dates. */
export function presetRange(id) {
  const today = pkToday();
  if (id === "today") return { preset: id, from: today, to: today };
  if (id === "yesterday") {
    const day = shiftDay(today, -1);
    return { preset: id, from: day, to: day };
  }
  if (id === "7d") return { preset: id, from: shiftDay(today, -6), to: today };
  if (id === "30d") return { preset: id, from: shiftDay(today, -29), to: today };
  if (id === "month") return { preset: id, from: `${today.slice(0, 8)}01`, to: today };
  if (id === "lastMonth") {
    const lastDay = shiftDay(`${today.slice(0, 8)}01`, -1);
    return { preset: id, from: `${lastDay.slice(0, 8)}01`, to: lastDay };
  }
  return { preset: "all", from: "", to: "" };
}

export const ALL_TIME = { preset: "all", from: "", to: "" };

/** Adds from/to to URLSearchParams (nothing for all time). */
export function applyRange(params, range) {
  if (range?.from && range?.to) {
    params.set("from", range.from);
    params.set("to", range.to);
  }
  return params;
}

/** `from=…&to=…` or "" — for string-built URLs. */
export function rangeQuery(range) {
  return range?.from && range?.to ? `from=${range.from}&to=${range.to}` : "";
}

/** Reads `?range=today` or `?from=…&to=…` (links from the dashboard). Falls back to `fallback`. */
export function rangeFromSearch(searchParams, fallback = ALL_TIME) {
  const preset = searchParams?.get("range");
  if (preset && DATE_PRESETS.some((p) => p.id === preset)) return presetRange(preset);
  const from = searchParams?.get("from") || "";
  const to = searchParams?.get("to") || from;
  if (VALID_DAY.test(from) && VALID_DAY.test(to)) {
    return from <= to ? { preset: "custom", from, to } : { preset: "custom", from: to, to: from };
  }
  return fallback;
}

function niceDay(day, withYear = false) {
  if (!day) return "";
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-PK", {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
}

/** Short words for the button: "Today", "Last 7 days", "3 Dec – 9 Dec". */
export function rangeLabel(range) {
  if (!range || range.preset === "all" || !range.from) return "All time";
  const preset = DATE_PRESETS.find((p) => p.id === range.preset);
  if (preset) return preset.label;
  if (range.from === range.to) return niceDay(range.from, range.from.slice(0, 4) !== pkToday().slice(0, 4));
  const otherYear = range.from.slice(0, 4) !== range.to.slice(0, 4);
  return `${niceDay(range.from, otherYear)} – ${niceDay(range.to, otherYear)}`;
}

/** The dates under the label, e.g. "Tue, 23 Dec" or "1 Dec – 23 Dec". */
function rangeDetail(range) {
  if (!range?.from) return "Every date";
  if (range.from === range.to) {
    return new Date(`${range.from}T12:00:00Z`).toLocaleDateString("en-PK", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  }
  return `${niceDay(range.from)} – ${niceDay(range.to)}`;
}

/* ---------- the picker ---------- */

/**
 * Smart date filter: one button showing the chosen dates; tap for quick ranges or exact dates.
 * Desktop: a dropdown under the button. Phone: a sheet from the bottom, within thumb reach.
 * `value` = { preset, from, to }; `onChange` gets the same shape. `presets` limits the choices.
 */
export function DateRangeFilter({ value = ALL_TIME, onChange, presets, align = "right", className, label = "Dates" }) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(value.from || "");
  const [to, setTo] = useState(value.to || "");
  const boxRef = useRef(null);
  const panelId = useId();
  const choices = presets ? DATE_PRESETS.filter((p) => presets.includes(p.id)) : DATE_PRESETS;
  const active = Boolean(value.from);
  const today = pkToday();

  function show() {
    setFrom(value.from || "");
    setTo(value.to || "");
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return undefined;
    function onKey(event) {
      if (event.key === "Escape") setOpen(false);
    }
    function onDown(event) {
      if (!boxRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  function pick(next) {
    setOpen(false);
    if (next.preset === value.preset && next.from === value.from && next.to === value.to) return;
    onChange(next);
  }

  // "To" may be left empty for a single day; dates typed the wrong way round are swapped.
  const end = to || from;
  const customReady = VALID_DAY.test(from) && VALID_DAY.test(end);
  const custom = from <= end ? { preset: "custom", from, to: end } : { preset: "custom", from: end, to: from };

  function applyCustom(event) {
    event.preventDefault();
    if (customReady) pick(custom);
  }

  return (
    <div ref={boxRef} className={cn("relative", className)}>
      <div
        className={cn(
          "flex h-10 items-stretch overflow-hidden rounded-lg border bg-white text-sm transition",
          active ? "border-indigo-300 ring-2 ring-indigo-50" : "border-slate-200 hover:border-slate-300"
        )}
      >
        <button
          type="button"
          onClick={() => (open ? setOpen(false) : show())}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={panelId}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 pl-2.5 pr-2 text-left"
        >
          <span
            className={cn(
              "grid h-7 w-7 shrink-0 place-items-center rounded-md",
              active ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-500"
            )}
          >
            <CalendarDays size={15} aria-hidden="true" />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="sr-only">{label}: </span>
            <span className={cn("block truncate font-semibold", active ? "text-indigo-700" : "text-slate-800")}>
              {rangeLabel(value)}
            </span>
            {active && value.preset !== "today" && value.preset !== "yesterday" && value.preset !== "custom" ? (
              <span className="hidden truncate text-[11px] text-slate-500 sm:block">{rangeDetail(value)}</span>
            ) : null}
          </span>
          <ChevronDown size={15} aria-hidden="true" className={cn("ml-auto shrink-0 text-slate-400 transition", open && "rotate-180")} />
        </button>
        {active ? (
          <button
            type="button"
            onClick={() => pick(ALL_TIME)}
            aria-label="Clear dates, show all time"
            title="Clear dates"
            className="grid w-9 shrink-0 cursor-pointer place-items-center border-l border-indigo-100 text-indigo-500 hover:bg-indigo-50 hover:text-indigo-700"
          >
            <X size={15} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {open ? (
        <>
          {/* Phone: dim the page behind the sheet. */}
          <div className="fixed inset-0 z-40 bg-slate-900/30 sm:hidden" aria-hidden="true" onClick={() => setOpen(false)} />
          <div
            id={panelId}
            role="dialog"
            aria-label="Choose dates"
            className={cn(
              "z-50 bg-white shadow-xl ring-1 ring-slate-200",
              "fixed inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-2xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]",
              "sm:absolute sm:inset-x-auto sm:bottom-auto sm:top-[calc(100%+0.4rem)] sm:w-[21rem] sm:rounded-xl sm:p-3",
              align === "left" ? "sm:left-0" : "sm:right-0"
            )}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 sm:hidden" aria-hidden="true" />
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-900">Show dates</p>
              <p className="text-xs text-slate-500">Pakistan time</p>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {choices.map((p) => {
                const chosen = value.preset === p.id || (p.id === "all" && !value.from);
                const detail = p.id === "all" ? "Every date" : rangeDetail(presetRange(p.id));
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => pick(presetRange(p.id))}
                    className={cn(
                      "flex min-h-12 cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left transition",
                      chosen
                        ? "border-indigo-500 bg-indigo-50 text-indigo-800"
                        : "border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:bg-slate-50"
                    )}
                  >
                    <span className="min-w-0 leading-tight">
                      <span className="block truncate text-sm font-semibold">{p.label}</span>
                      <span className="block truncate text-[11px] text-slate-500">{detail}</span>
                    </span>
                    {chosen ? <Check size={15} aria-hidden="true" className="shrink-0 text-indigo-600" /> : null}
                  </button>
                );
              })}
            </div>

            <form onSubmit={applyCustom} className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Pick exact dates</p>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-1 block text-xs text-slate-500">From</span>
                  <input
                    type="date"
                    value={from}
                    max={to || today}
                    onChange={(event) => setFrom(event.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-900 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-slate-500">To</span>
                  <input
                    type="date"
                    value={to}
                    min={from || undefined}
                    max={today}
                    onChange={(event) => setTo(event.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-900 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={!customReady}
                className="mt-2 inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-lg bg-indigo-600 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {customReady ? `Show ${rangeLabel(custom)}` : "Choose a date"}
              </button>
            </form>
          </div>
        </>
      ) : null}
    </div>
  );
}
