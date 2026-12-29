"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  CalendarClock,
  CheckCircle2,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  FileText,
  Truck,
  UserRound,
  Wallet,
  X,
  XCircle,
} from "@/components/icons";
import { AdminButton, AdminSelect, Badge } from "@/components/admin/ui";
import { CustomerAvatar, CustomerLink } from "@/components/admin/CustomerAvatar";
import { OrderCourier } from "@/components/admin/OrderCourier";
import { PostexParcel } from "@/components/admin/orders/PostexParcel";
import { confirmAction } from "@/components/admin/dialogs";
import { formatMoney } from "@/lib/admin";
import { whatsappChatUrl } from "@/lib/phone";
import { cn } from "@/lib/cn";
import {
  STATUSES,
  advanceLabel,
  advanceStatusLabel,
  advanceStatusTone,
  advanceTone,
  moneyState,
  paymentLabel,
  paymentTone,
  placedAt,
  statusLabel,
  telHref,
  tone,
} from "./format";

function Section({ icon: Icon, title, action, children, className }) {
  return (
    <section className={cn("rounded-2xl border border-slate-200/80 bg-white", className)}>
      <header className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
        <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Icon size={16} aria-hidden="true" className="text-indigo-500" />
          {title}
        </h3>
        {action}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

function Row({ label, value, strong, tone: rowTone }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1 text-sm">
      <span className="text-slate-500">{label}</span>
      <span
        className={cn(
          "tabular-nums",
          strong ? "text-base font-semibold text-slate-900" : "text-slate-700",
          rowTone === "green" && "font-semibold text-emerald-700",
          rowTone === "amber" && "font-semibold text-amber-700"
        )}
      >
        {value}
      </span>
    </div>
  );
}

function Step({ done, label, at }) {
  return (
    <li className="flex items-center gap-2.5 text-sm">
      <span className={cn("grid h-6 w-6 place-items-center rounded-full", done ? "bg-emerald-100 text-emerald-600" : "bg-slate-100 text-slate-300")}>
        <CheckCircle2 size={14} aria-hidden="true" />
      </span>
      <span className={done ? "font-medium text-slate-800" : "text-slate-400"}>{label}</span>
      {at ? <span className="ml-auto text-xs text-slate-400">{placedAt(at)}</span> : null}
    </li>
  );
}

/**
 * Everything about one order, over the list: customer, items with pictures, money, receipt, courier,
 * progress, and every action (status, advance, paid). `actions` come from the orders page so the list
 * refreshes after each change.
 */
export function OrderPanel({ order, open, onClose, couriers, actions, busy }) {
  const reduce = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setMounted(true), 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!mounted) return null;

  const c = order?.customer || {};
  const pay = order?.payment || {};
  const plan = pay.advancePlan || "none";
  const hasAdvance = plan !== "none";
  const wa = whatsappChatUrl(c.whatsapp || c.phone);
  const itemsTotal = (order?.items || []).reduce((sum, item) => sum + (item.unitPrice || 0) * (item.qty || 0), 0);
  const stepIndex = order ? ["new", "confirmed", "packed", "shipped", "delivered"].indexOf(order.status) : -1;

  const money = moneyState(order);

  /** Rare case only: money that did not come through the courier (e.g. the customer paid us directly). */
  async function markPaidByHand() {
    const ok = await confirmAction({
      title: `Mark ${order.orderNumber} as fully paid?`,
      content:
        "Only do this if the customer paid you directly. Courier cash-on-delivery settles by itself when you record the courier payment in Finance, so you do not need this for normal COD orders.",
      okText: "Mark paid",
      tone: "warning",
    });
    if (ok) actions.paid(order);
  }

  async function copyAddress() {
    const text = [c.name, c.phone, c.address, c.city].filter(Boolean).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  }

  return createPortal(
    <AnimatePresence>
      {open && order ? (
        <div className="fixed inset-0 z-[150]">
          <motion.div
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0.01 : 0.18 }}
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={`Order ${order.orderNumber}`}
            className="absolute inset-y-0 right-0 flex w-full max-w-2xl flex-col bg-slate-50 shadow-2xl"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={reduce ? { duration: 0.01 } : { type: "spring", duration: 0.35, bounce: 0 }}
          >
            {/* Header */}
            <div className="shrink-0 border-b border-slate-200 bg-white px-4 py-3 sm:px-5">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-slate-900">{order.orderNumber}</h2>
                    <Badge tone={tone(order.status)}>{statusLabel(order.status)}</Badge>
                    <Badge tone={advanceTone(plan)}>{advanceLabel(plan)}</Badge>
                    {order.source === "app" ? <Badge tone="indigo">App</Badge> : null}
                    {order.fragile ? <Badge tone="amber">Fragile</Badge> : null}
                  </div>
                  <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <CalendarClock size={13} aria-hidden="true" className="text-indigo-500" />
                    Placed {placedAt(order.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close order"
                  className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full text-slate-500 hover:bg-slate-100"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>
              {/* Actions */}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <AdminSelect
                  className="w-44"
                  aria-label={`Status of ${order.orderNumber}`}
                  value={order.status}
                  disabled={busy}
                  onChange={(e) => actions.status(order, e.target.value)}
                >
                  {STATUSES.map((item) => (
                    <option key={item} value={item}>
                      Mark {statusLabel(item)}
                    </option>
                  ))}
                </AdminSelect>
                {hasAdvance ? (
                  <>
                    <AdminButton type="button" variant="secondary" disabled={busy || pay.advanceStatus === "verified"} onClick={() => actions.advance(order, "verified")}>
                      Verify advance
                    </AdminButton>
                    <AdminButton type="button" variant="secondary" disabled={busy || pay.advanceStatus === "rejected"} onClick={() => actions.advance(order, "rejected")}>
                      Reject advance
                    </AdminButton>
                  </>
                ) : null}
                {c.phone ? (
                  <a href={telHref(c.phone)} className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-sm font-semibold text-white hover:bg-indigo-500">
                    <Phone size={15} aria-hidden="true" /> Call
                  </a>
                ) : null}
                {wa ? (
                  <a href={wa} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-sm font-semibold text-white hover:bg-emerald-500">
                    <MessageCircle size={15} aria-hidden="true" /> WhatsApp
                  </a>
                ) : null}
              </div>
            </div>

            {/* Body */}
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 sm:p-4">
              <Section
                icon={UserRound}
                title="Customer"
                action={
                  order.accountId ? (
                    <Link href={`/admin/users/${order.accountId}`} className="text-xs font-semibold text-indigo-600 hover:underline">
                      Full profile →
                    </Link>
                  ) : (
                    <span className="text-xs text-slate-400">Guest checkout</span>
                  )
                }
              >
                <div className="flex items-start gap-3">
                  <CustomerLink id={order.accountId} className="shrink-0 rounded-full">
                    <CustomerAvatar src={order.avatarUrl} name={c.name} size={52} />
                  </CustomerLink>
                  <div className="min-w-0 flex-1 space-y-1 text-sm">
                    <CustomerLink id={order.accountId} className="block text-base font-semibold text-slate-900">
                      {c.name || "—"}
                    </CustomerLink>
                    {c.phone ? (
                      <a href={telHref(c.phone)} className="flex items-center gap-2 text-slate-700 hover:text-indigo-600">
                        <Phone size={14} aria-hidden="true" className="text-indigo-500" /> {c.phone}
                      </a>
                    ) : null}
                    {c.whatsapp ? (
                      <a href={whatsappChatUrl(c.whatsapp) || undefined} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-emerald-700 hover:underline">
                        <MessageCircle size={14} aria-hidden="true" /> {c.whatsapp}
                      </a>
                    ) : null}
                    {c.email ? (
                      <a href={`mailto:${c.email}`} className="flex items-center gap-2 break-all text-slate-700 hover:text-indigo-600">
                        <Mail size={14} aria-hidden="true" className="text-indigo-500" /> {c.email}
                      </a>
                    ) : null}
                    <p className="flex items-start gap-2 text-slate-700">
                      <MapPin size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-indigo-500" />
                      <span>
                        {c.address || "—"}
                        {c.city ? <b className="font-semibold">, {c.city}</b> : null}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={copyAddress}
                    className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    <Copy size={13} aria-hidden="true" /> {copied ? "Copied" : "Copy address"}
                  </button>
                </div>
                {c.notes ? (
                  <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    <b>Note:</b> {c.notes}
                  </p>
                ) : null}
              </Section>

              <Section icon={Package} title={`Items (${(order.items || []).reduce((n, item) => n + (item.qty || 0), 0)})`}>
                <ul className="-my-2 divide-y divide-slate-100">
                  {(order.items || []).map((item, index) => (
                    <li key={`${order.id}-${index}`} className="flex items-center gap-3 py-2.5">
                      {item.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.image} alt="" className="h-14 w-14 shrink-0 rounded-xl border border-slate-100 bg-white object-cover" />
                      ) : (
                        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-400">
                          <Package size={20} aria-hidden="true" />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-sm font-medium text-slate-800" title={item.title}>
                          {item.title}
                        </p>
                        <p className="text-xs text-slate-500">
                          {item.qty} × {formatMoney(item.unitPrice)}
                          {item.slug ? (
                            <>
                              {" · "}
                              <a href={`/search?q=${encodeURIComponent(item.title)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-indigo-600 hover:underline">
                                View in store <ExternalLink size={11} aria-hidden="true" />
                              </a>
                            </>
                          ) : null}
                        </p>
                      </div>
                      <p className="shrink-0 text-sm font-semibold tabular-nums">{formatMoney((item.unitPrice || 0) * (item.qty || 0))}</p>
                    </li>
                  ))}
                </ul>
              </Section>

              <div className="grid gap-3 sm:grid-cols-2">
                <Section icon={Wallet} title="Payment">
                  <Row label="Items" value={formatMoney(order.subtotal || itemsTotal)} />
                  {order.discountAmount > 0 && !pay.loyaltyAmount ? <Row label={`Discount${pay.discountPercent ? ` (${pay.discountPercent}%)` : ""}`} value={`−${formatMoney(order.discountAmount)}`} tone="green" /> : null}
                  {pay.loyaltyAmount > 0 ? <Row label="Welcome-back 10%" value={`−${formatMoney(pay.loyaltyAmount)}`} tone="green" /> : null}
                  {pay.creditsUsed > 0 ? <Row label={`Game credits${pay.creditsRefunded ? " (returned)" : ""}`} value={`−${formatMoney(pay.creditsUsed)}`} tone="amber" /> : null}
                  <Row label="Delivery" value={order.shipping?.fee ? formatMoney(order.shipping.fee) : "Free"} />
                  <div className="my-1 border-t border-dashed border-slate-200" />
                  <Row label="Total" value={formatMoney(order.total)} strong />
                  {hasAdvance ? (
                    <>
                      <Row label="Advance paid" value={formatMoney(pay.advanceAmount || 0)} tone="green" />
                      <Row label="Balance on delivery" value={formatMoney(pay.balanceAmount || 0)} />
                    </>
                  ) : null}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge tone={paymentTone(pay.method)}>{paymentLabel(pay.method)}</Badge>
                    {money.label ? <Badge tone={money.tone}>{money.label}</Badge> : null}
                    {hasAdvance && pay.advanceStatus && money.key !== "check" ? <Badge tone={advanceStatusTone(pay.advanceStatus)}>{advanceStatusLabel(pay.advanceStatus)}</Badge> : null}
                  </div>
                  {money.hint && money.key !== "paid" ? <p className="mt-2 text-xs leading-5 text-slate-500" data-money-hint>{money.hint}</p> : null}
                  {money.key === "courier" || money.key === "unpaid" || money.key === "advance" ? (
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <Link href="/admin/money" className="font-semibold text-indigo-600 hover:underline">
                        Open Finance →
                      </Link>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={markPaidByHand}
                        className="cursor-pointer font-medium text-slate-400 underline-offset-2 hover:text-slate-700 hover:underline disabled:cursor-wait"
                      >
                        Customer paid us directly?
                      </button>
                    </div>
                  ) : null}
                </Section>

                <Section icon={Truck} title="Progress">
                  {order.status === "cancelled" || order.status === "returned" ? (
                    <p className="flex items-center gap-2 text-sm font-semibold text-rose-600">
                      <XCircle size={16} aria-hidden="true" /> {statusLabel(order.status)}
                    </p>
                  ) : (
                    <ol className="space-y-2">
                      <Step done={stepIndex >= 0} label="Placed" at={order.createdAt} />
                      <Step done={stepIndex >= 1} label="Confirmed" />
                      <Step done={stepIndex >= 2} label="Packed" />
                      <Step done={stepIndex >= 3} label="Shipped" at={order.shipping?.shippedAt} />
                      <Step done={stepIndex >= 4} label="Delivered" at={order.shipping?.deliveredAt} />
                    </ol>
                  )}
                </Section>
              </div>

              <Section icon={FileText} title={hasAdvance ? "Advance payment receipt" : "Payment receipt"}>
                {pay.receipt?.url ? (
                  <a href={pay.receipt.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-slate-200 bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={pay.receipt.url} alt={`Receipt for ${order.orderNumber}`} className="max-h-72 w-full object-contain" />
                    <span className="block border-t border-slate-100 px-3 py-1.5 text-xs font-semibold text-indigo-600">Open full size</span>
                  </a>
                ) : (
                  <p className="text-sm text-slate-400">{hasAdvance ? "Advance receipt missing." : "No payment receipt attached."}</p>
                )}
              </Section>

              <PostexParcel key={order.id} order={order} onChanged={actions.reload} />

              <div className="rounded-2xl border border-slate-200/80 bg-white p-1">
                <OrderCourier order={order} couriers={couriers} onSaved={actions.reload} />
              </div>
            </div>
          </motion.aside>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
