"use client";

import { useState } from "react";
import { CalendarClock, ChevronRight, Eye, MessageCircle, Package, Phone } from "@/components/icons";
import { AdminSelect, Badge } from "@/components/admin/ui";
import { CustomerAvatar, CustomerLink } from "@/components/admin/CustomerAvatar";
import { formatMoney } from "@/lib/admin";
import { whatsappChatUrl } from "@/lib/phone";
import { cn } from "@/lib/cn";
import {
  STATUSES,
  advanceLabel,
  advanceTone,
  moneyState,
  paymentLabel,
  paymentTone,
  placedAt,
  statusLabel,
  telHref,
  tone,
} from "./format";

const stop = (event) => event.stopPropagation();

function Thumb({ item, size = 44 }) {
  const [broken, setBroken] = useState(false);
  return item?.image && !broken ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={item.image}
      alt=""
      loading="lazy"
      onError={() => setBroken(true)}
      style={{ width: size, height: size }}
      className="shrink-0 rounded-lg border border-slate-100 bg-white object-cover"
    />
  ) : (
    <span style={{ width: size, height: size }} className="grid shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400">
      <Package size={18} aria-hidden="true" />
    </span>
  );
}

/** The first product with its picture, the name cut with "…", and how many more. */
function ItemsCell({ order }) {
  const items = order.items || [];
  const first = items[0];
  const units = items.reduce((n, item) => n + (item.qty || 0), 0);
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <div className="relative">
        <Thumb item={first} />
        {items.length > 1 ? (
          <span className="absolute -bottom-1 -right-1 rounded-full bg-slate-900 px-1.5 text-[10px] font-bold leading-4 text-white ring-2 ring-white">
            +{items.length - 1}
          </span>
        ) : null}
      </div>
      <div className="group/name relative min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-800" aria-label={items.map((item) => `${item.qty} × ${item.title}`).join(", ")}>
          {first?.title || "—"}
        </p>
        {first ? (
          <div
            role="tooltip"
            data-name-tip
            className="pointer-events-none invisible absolute left-0 top-full z-30 mt-1 w-max max-w-[min(420px,80vw)] rounded-lg bg-slate-900 px-3 py-2 text-xs leading-5 text-white opacity-0 shadow-xl transition group-hover/name:visible group-hover/name:opacity-100"
          >
            {items.map((item, index) => (
              <p key={index}>
                <b className="tabular-nums text-slate-300">{item.qty} ×</b> {item.title}
              </p>
            ))}
          </div>
        ) : null}
        <p className="truncate text-xs text-slate-500">
          {units} unit{units === 1 ? "" : "s"}
          {items.length > 1 ? ` · ${items.length} products` : ""}
        </p>
      </div>
    </div>
  );
}

function shortMethod(method) {
  if (method === "cod") return "COD";
  if (method === "bank") return "Bank";
  return paymentLabel(method);
}

/** "COD" / "Adv 50%": short enough to sit beside the status badge. */
function planLabel(plan) {
  return !plan || plan === "none" ? "COD" : `Adv ${plan}%`;
}

/** One badge for where the money stands; "Check receipt" opens the order to look at it first. */
function MoneyBadge({ order, onOpen }) {
  const state = moneyState(order);
  if (!state.label) return null;
  if (state.key === "check" && onOpen) {
    return (
      <button
        type="button"
        title={state.hint}
        onClick={(event) => {
          event.stopPropagation();
          onOpen(order);
        }}
        className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 transition hover:bg-amber-200"
      >
        <Eye size={12} aria-hidden="true" />
        {state.label}
      </button>
    );
  }
  return (
    <span title={state.hint} data-money-state={state.key}>
      <Badge tone={state.tone}>{state.label}</Badge>
    </span>
  );
}

function MoneyCell({ order, onOpen }) {
  const pay = order.payment || {};
  const hasAdvance = (pay.advancePlan || "none") !== "none";
  return (
    <div className="min-w-0 whitespace-nowrap">
      <div className="flex items-center gap-1.5">
        <p className="text-sm font-semibold tabular-nums text-slate-900">{formatMoney(order.total)}</p>
        <Badge tone={paymentTone(pay.method)}>{shortMethod(pay.method)}</Badge>
      </div>
      <div className="mt-1 flex items-center gap-1">
        <MoneyBadge order={order} onOpen={onOpen} />
      </div>
      {hasAdvance ? (
        <p className="mt-0.5 truncate text-[11px] tabular-nums text-slate-500" title={`Advance ${formatMoney(pay.advanceAmount || 0)} · Balance ${formatMoney(pay.balanceAmount || 0)}`}>
          Adv <b className="text-emerald-700">{formatMoney(pay.advanceAmount || 0)}</b> · Due {formatMoney(pay.balanceAmount || 0)}
        </p>
      ) : pay.loyaltyAmount > 0 ? (
        <p className="mt-0.5 text-[11px] font-semibold text-emerald-700">Welcome-back −{formatMoney(pay.loyaltyAmount)}</p>
      ) : null}
      {pay.creditsUsed > 0 ? <p className="text-[11px] font-semibold text-amber-700">Credits −{formatMoney(pay.creditsUsed)}</p> : null}
    </div>
  );
}

function IconLink({ href, label, className, children, external }) {
  if (!href) return null;
  return (
    <a
      href={href}
      onClick={stop}
      aria-label={label}
      title={label}
      target={external ? "_blank" : undefined}
      rel={external ? "noreferrer" : undefined}
      className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-lg border transition", className)}
    >
      {children}
    </a>
  );
}

function RowActions({ order, actions, busy, onOpen }) {
  const c = order.customer || {};
  return (
    <div className="flex items-center justify-end gap-1.5" onClick={stop}>
      <AdminSelect
        className="w-[126px] shrink-0"
        aria-label={`Status of ${order.orderNumber}`}
        value={order.status}
        disabled={busy}
        onChange={(e) => actions.status(order, e.target.value)}
      >
        {STATUSES.map((item) => (
          <option key={item} value={item}>
            {statusLabel(item)}
          </option>
        ))}
      </AdminSelect>
      <IconLink href={c.phone ? telHref(c.phone) : ""} label={`Call ${c.name || "customer"}`} className="border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100">
        <Phone size={15} aria-hidden="true" />
      </IconLink>
      <IconLink
        href={whatsappChatUrl(c.whatsapp || c.phone) || ""}
        external
        label={`WhatsApp ${c.name || "customer"}`}
        className="border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
      >
        <MessageCircle size={15} aria-hidden="true" />
      </IconLink>
      <button
        type="button"
        onClick={() => onOpen(order)}
        aria-label={`View order ${order.orderNumber}`}
        title="View all details"
        className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-lg bg-slate-900 text-white transition hover:bg-slate-700"
      >
        <Eye size={15} aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * Orders as a table on laptops (one row each, actions at the end) and as tappable rows on phones.
 * A click on a row opens the full order; buttons and links inside a row do their own job.
 */
export function OrdersTable({ orders, actions, busyId, selectedId, onOpen }) {
  const openOnKey = (event, order) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen(order);
    }
  };

  return (
    <>
      {/* Wide screens (1280px+) */}
      <div className="hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm xl:block">
        <div>
          <table className="w-full table-fixed text-left text-sm" data-orders-table>
            <colgroup>
              <col className="w-[192px]" />
              <col className="w-[150px] 2xl:w-[200px]" />
              <col />
              <col className="w-[172px] 2xl:w-[184px]" />
              <col className="w-[292px]" />
            </colgroup>
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] [&_th:first-child]:rounded-tl-2xl [&_th:last-child]:rounded-tr-2xl font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">Order</th>
                <th scope="col" className="px-3 py-3">Customer</th>
                <th scope="col" className="px-3 py-3">Products</th>
                <th scope="col" className="px-3 py-3">Total</th>
                <th scope="col" className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 [&_tr:last-child_td:first-child]:rounded-bl-2xl [&_tr:last-child_td:last-child]:rounded-br-2xl">
              {orders.map((order) => {
                const c = order.customer || {};
                const plan = order.payment?.advancePlan || "none";
                return (
                  <tr
                    key={order.id}
                    data-order-row={order.orderNumber}
                    tabIndex={0}
                    onClick={() => onOpen(order)}
                    onKeyDown={(event) => openOnKey(event, order)}
                    aria-label={`Order ${order.orderNumber}, ${c.name || ""}`}
                    className={cn(
                      "cursor-pointer align-middle transition hover:bg-indigo-50/40 focus-visible:bg-indigo-50/60 focus-visible:outline-none",
                      selectedId === order.id && "bg-indigo-50/70",
                      busyId === order.id && "opacity-60"
                    )}
                  >
                    <td className="py-3 pl-4 pr-2">
                      <p className="flex items-center gap-1.5 font-semibold text-slate-900">
                        <span className="truncate">{order.orderNumber}</span>
                        {order.source === "app" ? (
                          <span title="Placed in the app" className="shrink-0 rounded bg-indigo-50 px-1 text-[10px] font-bold leading-4 text-indigo-600">
                            App
                          </span>
                        ) : null}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                        <CalendarClock size={12} aria-hidden="true" className="shrink-0 text-indigo-400" />
                        <time dateTime={order.createdAt} className="truncate">{placedAt(order.createdAt)}</time>
                      </p>
                      <div className="mt-1 flex items-center gap-1 whitespace-nowrap">
                        <Badge tone={tone(order.status)}>{statusLabel(order.status)}</Badge>
                        <Badge tone={advanceTone(plan)}>
                          <span title={advanceLabel(plan)}>{planLabel(plan)}</span>
                        </Badge>
                      </div>
                      {order.shipping?.courier ? (
                        <p className="mt-1 truncate text-[11px] text-slate-500">
                          {order.shipping.courier}
                          {order.shipping.trackingNumber ? ` · ${order.shipping.trackingNumber}` : ""}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span onClick={stop} className="shrink-0">
                          <CustomerLink id={order.accountId} className="block rounded-full">
                            <CustomerAvatar src={order.avatarUrl} name={c.name} size={34} />
                          </CustomerLink>
                        </span>
                        <div className="min-w-0">
                          <span onClick={stop}>
                            <CustomerLink id={order.accountId} className={cn("block truncate font-semibold text-slate-800", order.accountId && "hover:underline")}>
                              {c.name || "—"}
                            </CustomerLink>
                          </span>
                          <p className="truncate text-xs text-slate-500">{c.phone}</p>
                          <p className="truncate text-xs text-slate-400">{c.city}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <ItemsCell order={order} />
                    </td>
                    <td className="px-3 py-3">
                      <MoneyCell order={order} onOpen={onOpen} />
                    </td>
                    <td className="px-4 py-3">
                      <RowActions order={order} actions={actions} busy={busyId === order.id} onOpen={onOpen} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Phones, tablets and small laptops */}
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm xl:hidden" data-orders-list>
        {orders.map((order) => {
          const c = order.customer || {};
          const plan = order.payment?.advancePlan || "none";
          return (
            <li key={order.id}>
              <div
                role="button"
                tabIndex={0}
                onClick={() => onOpen(order)}
                onKeyDown={(event) => openOnKey(event, order)}
                className={cn("flex cursor-pointer gap-3 p-3 transition active:bg-slate-50", busyId === order.id && "opacity-60")}
              >
                <div className="relative h-fit shrink-0">
                  <Thumb item={order.items?.[0]} size={56} />
                  {(order.items?.length || 0) > 1 ? (
                    <span className="absolute -bottom-1 -right-1 rounded-full bg-slate-900 px-1.5 text-[10px] font-bold leading-4 text-white ring-2 ring-white">
                      +{order.items.length - 1}
                    </span>
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-slate-900">{order.orderNumber}</p>
                    <p className="shrink-0 font-semibold tabular-nums text-slate-900">{formatMoney(order.total)}</p>
                  </div>
                  <p className="truncate text-sm text-slate-600">{order.items?.[0]?.title}</p>
                  <div className="mt-1 flex items-center gap-1.5">
                    <CustomerAvatar src={order.avatarUrl} name={c.name} size={20} />
                    <p className="min-w-0 truncate text-xs text-slate-500">
                      <b className="font-semibold text-slate-700">{c.name}</b> · {c.city} · {placedAt(order.createdAt)}
                    </p>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                    <Badge tone={tone(order.status)}>{statusLabel(order.status)}</Badge>
                    <Badge tone={advanceTone(plan)}>{planLabel(plan)}</Badge>
                    <MoneyBadge order={order} />
                  </div>
                </div>
                <ChevronRight size={18} aria-hidden="true" className="mt-5 shrink-0 text-slate-300" />
              </div>
              <div className="flex items-center gap-1.5 px-3 pb-3" onClick={stop}>
                <AdminSelect
                  className="min-w-0 flex-1"
                  aria-label={`Status of ${order.orderNumber}`}
                  value={order.status}
                  disabled={busyId === order.id}
                  onChange={(e) => actions.status(order, e.target.value)}
                >
                  {STATUSES.map((item) => (
                    <option key={item} value={item}>
                      Mark {statusLabel(item)}
                    </option>
                  ))}
                </AdminSelect>
                <IconLink href={c.phone ? telHref(c.phone) : ""} label={`Call ${c.name || "customer"}`} className="h-10 w-10 border-indigo-200 bg-indigo-50 text-indigo-700">
                  <Phone size={16} aria-hidden="true" />
                </IconLink>
                <IconLink
                  href={whatsappChatUrl(c.whatsapp || c.phone) || ""}
                  external
                  label={`WhatsApp ${c.name || "customer"}`}
                  className="h-10 w-10 border-emerald-200 bg-emerald-50 text-emerald-700"
                >
                  <MessageCircle size={16} aria-hidden="true" />
                </IconLink>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
