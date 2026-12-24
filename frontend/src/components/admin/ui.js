"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "@/components/icons";
import { cn } from "@/lib/cn";

export function PageHeader({ title, description, actions }) {
  return (
    <div className="mb-4 lg:mb-5">
      {/* The button shares the title's line, so the description can use the full phone width. */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h1 className="min-w-0 break-words text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {description ? <p className="mt-1 break-words text-sm text-slate-500">{description}</p> : null}
    </div>
  );
}

export function Card({ className, children }) {
  return (
    <div className={cn("rounded-xl border border-slate-200/80 bg-white shadow-sm", className)}>
      {children}
    </div>
  );
}

export function CardHeader({ title, description, action }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-3 py-3 sm:px-4">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        {description ? <p className="text-xs text-slate-500">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

const STAT_TONES = {
  slate: "from-slate-50 to-white",
  indigo: "from-indigo-50 to-white",
  emerald: "from-emerald-50 to-white",
  amber: "from-amber-50 to-white",
  rose: "from-rose-50 to-white",
  sky: "from-sky-50 to-white",
};

/** Icon tile colours for StatCard's optional icon. */
const STAT_ICONS = {
  slate: "bg-slate-100 text-slate-600",
  indigo: "bg-indigo-100 text-indigo-600",
  emerald: "bg-emerald-100 text-emerald-600",
  amber: "bg-amber-100 text-amber-600",
  rose: "bg-rose-100 text-rose-600",
  sky: "bg-sky-100 text-sky-600",
};

const STAT_RINGS = {
  slate: "ring-slate-400",
  indigo: "ring-indigo-500",
  emerald: "ring-emerald-500",
  amber: "ring-amber-500",
  rose: "ring-rose-500",
  sky: "ring-sky-500",
};

/**
 * A number with its label. Give `href` (opens that page) or `onClick` (e.g. filters the list) to make the
 * whole card a button; `active` rings it when it is the filter in use.
 */
export function StatCard({ label, value, hint, tone = "slate", href, onClick, active = false, title, icon: Icon }) {
  const clickable = Boolean(href || onClick);
  const body = (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          {Icon ? (
            <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg sm:h-9 sm:w-9", STAT_ICONS[tone] || STAT_ICONS.slate)}>
              <Icon size={18} aria-hidden="true" />
            </span>
          ) : null}
          <span className="text-xs font-semibold leading-tight text-slate-500 sm:text-[11px] sm:uppercase sm:tracking-wide">{label}</span>
        </span>
        {clickable ? (
          <ArrowUpRight
            size={15}
            aria-hidden="true"
            className="-mr-0.5 -mt-0.5 shrink-0 text-slate-300 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-indigo-500"
          />
        ) : null}
      </span>
      <span className="mt-1 block break-words text-lg font-semibold tabular-nums text-slate-900 sm:mt-2 sm:text-2xl">{value}</span>
      {hint ? <span className="mt-0.5 block text-xs leading-snug text-slate-500 sm:mt-1">{hint}</span> : null}
    </>
  );
  const shell = cn(
    "block h-full rounded-xl border border-slate-200/80 bg-white bg-gradient-to-br p-3 text-left shadow-sm sm:p-4",
    STAT_TONES[tone] || STAT_TONES.slate,
    clickable &&
      "group w-full cursor-pointer transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 active:translate-y-0",
    active && cn("ring-2 ring-offset-1", STAT_RINGS[tone] || STAT_RINGS.indigo)
  );
  if (href) {
    return (
      <Link href={href} className={shell} title={title}>
        {body}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={shell} aria-pressed={active} title={title}>
        {body}
      </button>
    );
  }
  return <div className={shell}>{body}</div>;
}

export function AdminField({ label, children, className }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </span>
      {children}
    </label>
  );
}

export function AdminInput({ className, ...props }) {
  return (
    <input
      className={cn(
        "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100",
        className
      )}
      {...props}
    />
  );
}

export function AdminSelect({ className, children, ...props }) {
  return (
    <div className={cn("relative", className || "w-full")}>
      <select
        className="h-10 w-full cursor-pointer appearance-none rounded-lg border border-slate-200 bg-white py-2 pl-3 pr-9 text-sm font-medium text-slate-900 outline-none transition hover:border-slate-300 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        size={16}
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
      />
    </div>
  );
}

/**
 * Search row used at the top of list screens.
 * Phone: search box + button on one line, filters (children) below. Desktop: everything on one line.
 */
export function FilterBar({ value, onChange, onSubmit, placeholder, children, className }) {
  return (
    <form
      onSubmit={onSubmit}
      className={cn("grid grid-cols-[minmax(0,1fr)_auto] gap-2 lg:flex lg:flex-wrap", className)}
    >
      <AdminInput
        className="lg:min-w-[220px] lg:flex-1"
        type="search"
        enterKeyHint="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
      <AdminButton type="submit" variant="secondary" className="lg:order-last">
        Search
      </AdminButton>
      {children ? (
        <div className="col-span-2 grid auto-cols-fr grid-flow-col gap-2 lg:contents">{children}</div>
      ) : null}
    </form>
  );
}

function PageIconButton({ label, disabled, onClick, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition",
        "hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700",
        "disabled:cursor-not-allowed disabled:border-slate-100 disabled:bg-slate-50 disabled:text-slate-300 disabled:hover:bg-slate-50 disabled:hover:text-slate-300"
      )}
    >
      {children}
    </button>
  );
}

export function Pagination({ page = 1, pages = 1, total = 0, limit = 10, onPageChange, onLimitChange }) {
  const safePages = Math.max(1, pages || 1);
  const current = Math.min(Math.max(1, page || 1), safePages);
  const from = total === 0 ? 0 : (current - 1) * limit + 1;
  const to = Math.min(total, current * limit);

  // The pager sits under the list, so on a phone a page change goes back up to the first row.
  function go(next) {
    onPageChange?.(next);
    if (window.innerWidth < 1024) {
      document.querySelector("[data-list-top]")?.scrollIntoView({ block: "start" });
    }
  }

  const pageItems = [];
  const windowSize = 5;
  let start = Math.max(1, current - Math.floor(windowSize / 2));
  let end = Math.min(safePages, start + windowSize - 1);
  start = Math.max(1, end - windowSize + 1);
  for (let i = start; i <= end; i += 1) pageItems.push(i);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-3 py-3 sm:px-4">
      <p className="text-xs text-slate-500">
        Showing <span className="font-semibold text-slate-700">{from}</span>–
        <span className="font-semibold text-slate-700">{to}</span> of{" "}
        <span className="font-semibold text-slate-700">{total}</span>
      </p>

      <div className="contents sm:flex sm:flex-wrap sm:items-center sm:gap-3">
        {onLimitChange ? (
          <label className="flex items-center gap-2 text-xs text-slate-500">
            <span className="hidden sm:inline">Rows</span>
            <AdminSelect
              className="w-[7.5rem]"
              value={String(limit)}
              onChange={(event) => onLimitChange(Number(event.target.value))}
              aria-label="Rows per page"
            >
              {[10, 20, 30, 50].map((size) => (
                <option key={size} value={size}>
                  {size} / page
                </option>
              ))}
            </AdminSelect>
          </label>
        ) : null}

        {safePages > 1 ? (
          <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 sm:hidden">
            <AdminButton type="button" variant="secondary" disabled={current <= 1} onClick={() => go(current - 1)}>
              <ChevronLeft size={16} aria-hidden="true" />
              Previous
            </AdminButton>
            <span className="px-1 text-sm font-semibold tabular-nums text-slate-700">
              {current} / {safePages}
            </span>
            <AdminButton type="button" variant="secondary" disabled={current >= safePages} onClick={() => go(current + 1)}>
              Next
              <ChevronRight size={16} aria-hidden="true" />
            </AdminButton>
          </div>
        ) : null}

        <div className="hidden items-center gap-1 rounded-xl border border-slate-200 bg-slate-50/80 p-1 sm:inline-flex">
          <PageIconButton
            label="First page"
            disabled={current <= 1}
            onClick={() => go(1)}
          >
            <ChevronsLeft size={16} strokeWidth={2.25} aria-hidden="true" />
          </PageIconButton>
          <PageIconButton
            label="Previous page"
            disabled={current <= 1}
            onClick={() => go(current - 1)}
          >
            <ChevronLeft size={16} strokeWidth={2.25} aria-hidden="true" />
          </PageIconButton>

          {pageItems.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => go(item)}
              aria-current={item === current ? "page" : undefined}
              className={cn(
                "inline-flex h-9 min-w-9 cursor-pointer items-center justify-center rounded-lg px-2 text-sm font-semibold transition",
                item === current
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-white hover:text-indigo-700"
              )}
            >
              {item}
            </button>
          ))}

          <PageIconButton
            label="Next page"
            disabled={current >= safePages}
            onClick={() => go(current + 1)}
          >
            <ChevronRight size={16} strokeWidth={2.25} aria-hidden="true" />
          </PageIconButton>
          <PageIconButton
            label="Last page"
            disabled={current >= safePages}
            onClick={() => go(safePages)}
          >
            <ChevronsRight size={16} strokeWidth={2.25} aria-hidden="true" />
          </PageIconButton>
        </div>
      </div>
    </div>
  );
}

export function AdminTextarea({ className, ...props }) {
  return (
    <textarea
      className={cn(
        "min-h-24 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100",
        className
      )}
      {...props}
    />
  );
}

export function AdminButton({ variant = "primary", className, ...props }) {
  const variants = {
    primary: "bg-indigo-600 text-white hover:bg-indigo-500",
    secondary: "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
    danger: "bg-rose-600 text-white hover:bg-rose-500",
    ghost: "text-slate-600 hover:bg-slate-100",
  };
  return (
    <button
      className={cn(
        "inline-flex h-10 min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold transition disabled:opacity-50 lg:min-h-0",
        variants[variant] || variants.primary,
        className
      )}
      {...props}
    />
  );
}

export function Badge({ children, tone = "slate" }) {
  const tones = {
    slate: "bg-slate-100 text-slate-700",
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    rose: "bg-rose-50 text-rose-700",
    indigo: "bg-indigo-50 text-indigo-700",
  };
  return (
    <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize", tones[tone])}>
      {children}
    </span>
  );
}

/** Table on desktop. On phones each row becomes a card (`renderCard`), so nothing scrolls sideways. */
export function DataTable({ columns, rows, renderCard, empty = "No data yet." }) {
  if (!rows?.length) {
    return <p className="px-4 py-8 text-center text-sm text-slate-500">{empty}</p>;
  }
  return (
    <>
    <ul data-list-top className="grid scroll-mt-16 divide-y divide-slate-100 xl:hidden">
      {rows.map((row) => (
        <li key={row.id} className={cn("min-w-0 p-3 sm:p-4", row.blocked && "bg-rose-50/40")}>
          {renderCard(row)}
        </li>
      ))}
    </ul>
    <div className="hidden overflow-x-auto xl:block">
      <table className="min-w-full text-left text-sm">
        <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] uppercase tracking-wide text-slate-500">
          <tr>
            {columns.map((col) => (
              <th key={col.key} className={cn("px-4 py-3 font-semibold", col.headerClassName)}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              className={cn(
                "border-b border-slate-50 last:border-0 hover:bg-slate-50/70",
                row.blocked && "bg-rose-50/40"
              )}
            >
              {columns.map((col) => (
                <td key={col.key} className={cn("px-4 py-3.5 align-middle text-slate-700", col.className)}>
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}
