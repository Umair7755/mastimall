"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Eye, LogIn, MessageCircle, MousePointerClick, Phone, Search, ShoppingBag, ShoppingCart, Trash2, CreditCard } from "lucide-react";
import { Badge, Card, CardHeader } from "@/components/admin/ui";
import { adminFetch, formatMoney } from "@/lib/admin";
import { cn } from "@/lib/cn";
import { whatsappChatUrl } from "@/lib/phone";
import { Avatar } from "@/components/admin/visitors/Avatar";
import { DEVICE_LABEL, duration, pageName, pkDate, pkTime, timeAgo } from "@/components/admin/visitors/bits";

const LOOK = {
  page: { icon: MousePointerClick, tone: "bg-slate-100 text-slate-500" },
  product: { icon: Eye, tone: "bg-sky-50 text-sky-600" },
  search: { icon: Search, tone: "bg-violet-50 text-violet-600" },
  checkout: { icon: CreditCard, tone: "bg-amber-50 text-amber-600" },
  checkout_phone: { icon: Phone, tone: "bg-amber-50 text-amber-700" },
  add_cart: { icon: ShoppingCart, tone: "bg-emerald-50 text-emerald-600" },
  remove_cart: { icon: Trash2, tone: "bg-rose-50 text-rose-500" },
  signin: { icon: LogIn, tone: "bg-indigo-50 text-indigo-600" },
  order: { icon: CheckCircle2, tone: "bg-emerald-600 text-white" },
};

function describe(e) {
  switch (e.type) {
    case "product":
      return { text: `Viewed ${e.title || pageName(e.path)}`, strong: true };
    case "search":
      return { text: e.query ? `Searched "${e.query}"` : "Opened search", strong: true };
    case "checkout":
      return { text: "Opened checkout", strong: true };
    case "checkout_phone":
      return { text: "Typed their phone at checkout", strong: true };
    case "add_cart":
      return { text: `Added ${e.qty > 1 ? `${e.qty} × ` : ""}${e.title} to cart`, strong: true };
    case "remove_cart":
      return { text: `Removed ${e.title} from cart`, strong: true };
    case "signin":
      return { text: e.title || "Signed in", strong: true };
    case "order":
      return { text: `Placed order ${e.ref || e.title}${e.value ? ` · ${formatMoney(e.value)}` : ""}`, strong: true };
    default:
      return { text: pageName(e.path, e.title), strong: false };
  }
}

export default function VisitorPage({ params }) {
  const { visitorId } = use(params);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    adminFetch(`/admin/visitors/${encodeURIComponent(visitorId)}`)
      .then((res) => alive && setData(res))
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, [visitorId]);

  return (
    <div className="mx-auto min-w-0 max-w-3xl">
      <Link href="/admin/visitors" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-800">
        <ArrowLeft size={16} aria-hidden="true" /> Visitors
      </Link>
      {error ? <p className="text-sm text-rose-600">{error}</p> : !data ? <p className="text-sm text-slate-500">Loading…</p> : <Visitor data={data} />}
    </div>
  );
}

function Visitor({ data }) {
  const v = data.visitor;
  const wa = whatsappChatUrl(v.phone, `Assalam o Alaikum${v.name ? ` ${v.name.split(" ")[0]}` : ""}! This is Masti Mall.`);
  const facts = [
    ["First visit", pkDate(v.firstDay)],
    ["Days visited", v.totalDays],
    ["Came from", [v.source, v.campaign].filter(Boolean).join(" · ") || "Unknown"],
    ["Device", [DEVICE_LABEL[v.device] || v.device, v.os, v.browser].filter(Boolean).join(" · ") || "Unknown"],
    ["City", [v.city, v.region].filter(Boolean).join(", ") || "Unknown"],
    ...(v.browsers > 1 ? [["Devices used", `${v.browsers} phones / computers`]] : []),
  ];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Card className="p-4">
        <div className="flex items-center gap-3">
          <Avatar v={v} size="h-14 w-14" />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <span className="truncate">{v.label}</span>
              {v.live ? <Badge tone="green">On the store now</Badge> : null}
            </p>
            <p className="truncate text-sm text-slate-500">
              {[v.phone, v.email].filter(Boolean).join(" · ") || "Not signed in, no phone given yet"}
              {v.joinedWith ? ` · joined with ${v.joinedWith}` : ""}
            </p>
          </div>
        </div>
        {v.phone ? (
          <div className="mt-3 flex gap-2">
            <a href={`tel:${v.phone}`} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700">
              <Phone size={15} aria-hidden="true" /> Call
            </a>
            {wa ? (
              <a href={wa} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-sm font-semibold text-white">
                <MessageCircle size={15} aria-hidden="true" /> WhatsApp
              </a>
            ) : null}
          </div>
        ) : null}
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-slate-100 pt-3 text-sm sm:grid-cols-3">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-slate-500">{label}</dt>
              <dd className="truncate font-semibold text-slate-800">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      {data.carts.some((c) => c.status === "active" && c.items.length) || data.orders.length ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
          {data.carts
            .filter((c) => c.status === "active" && c.items.length)
            .slice(0, 1)
            .map((c) => (
              <Card key="cart">
                <CardHeader title="In their cart now" description={`Last seen ${timeAgo(c.lastSeenAt)}`} />
                <ul className="divide-y divide-slate-100 text-sm">
                  {c.items.map((i) => (
                    <li key={i.title} className="truncate px-3 py-2 sm:px-4">
                      {i.qty} × {i.title}
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          {data.orders.length ? (
            <Card>
              <CardHeader title="Orders" />
              <ul className="divide-y divide-slate-100 text-sm">
                {data.orders.map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-2 px-3 py-2 sm:px-4">
                    <Link href={`/admin/orders?q=${o.orderNumber}`} className="font-semibold text-indigo-600">
                      {o.orderNumber}
                    </Link>
                    <span className="text-slate-500">
                      {formatMoney(o.total)} · {o.status}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      ) : null}

      <h2 className="mt-1 flex items-center gap-2 text-base font-semibold text-slate-900">
        <ShoppingBag size={18} className="text-indigo-500" aria-hidden="true" /> Their path
      </h2>
      {!data.timeline.length ? (
        <Card className="p-4">
          <p className="text-sm text-slate-500">No detailed history yet. Pages are recorded from now on.</p>
        </Card>
      ) : (
        data.timeline.map((day) => (
          <Card key={day.day}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-slate-100 px-3 py-2.5 sm:px-4">
              <p className="text-sm font-semibold text-slate-900">{pkDate(day.day)}</p>
              <p className="text-xs text-slate-500">{[day.source && `from ${day.source}`, DEVICE_LABEL[day.device] || day.device, day.city].filter(Boolean).join(" · ")}</p>
            </div>
            <ol className="relative px-3 py-2 sm:px-4">
              {day.events.map((e, i) => {
                const look = LOOK[e.type] || LOOK.page;
                const Icon = look.icon;
                const { text, strong } = describe(e);
                return (
                  <li key={`${e.at}-${i}`} className="relative flex gap-3 pb-3 last:pb-1">
                    {i < day.events.length - 1 ? <span className="absolute left-[13px] top-7 h-[calc(100%-1.5rem)] w-px bg-slate-200" aria-hidden="true" /> : null}
                    <span className={cn("relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full", look.tone)}>
                      <Icon size={14} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1 pt-0.5">
                      <p className={cn("text-sm", strong ? "font-semibold text-slate-900" : "text-slate-700")}>{text}</p>
                      <p className="text-xs text-slate-400">
                        {pkTime(e.at)}
                        {e.seconds ? ` · stayed ${duration(e.seconds)}` : ""}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>
        ))
      )}
    </div>
  );
}
