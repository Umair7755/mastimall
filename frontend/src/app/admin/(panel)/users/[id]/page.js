"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Ban,
  Banknote,
  CalendarDays,
  Clock,
  Coins,
  Eye,
  Gamepad2,
  Gift,
  Globe,
  Heart,
  History,
  Laptop,
  LogIn,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  PackageCheck,
  Phone,
  Search,
  ShieldOff,
  ShoppingCart,
  Smartphone,
  Trophy,
  X,
} from "@/components/icons";
import { StatusPieChart, UserOrdersTrendChart } from "@/components/admin/Charts";
import {
  AdminButton,
  AdminSelect,
  Badge,
  Card,
  CardHeader,
  Pagination,
  StatCard,
} from "@/components/admin/ui";
import { adminFetch, formatMoney } from "@/lib/admin";
import { CustomerAvatar } from "@/components/admin/CustomerAvatar";
import { cn } from "@/lib/cn";
import { whatsappChatUrl } from "@/lib/phone";
import { confirmAction, notify } from "@/components/admin/dialogs";
import { useAdminCrumb } from "@/lib/adminCrumbs";

const STATUSES = ["new", "confirmed", "packed", "shipped", "delivered", "cancelled", "returned"];

const TABS = [
  { id: "orders", label: "Orders", icon: Package },
  { id: "visits", label: "Visits", icon: Globe },
  { id: "activity", label: "Activity", icon: History },
  { id: "games", label: "Games & rewards", icon: Gamepad2 },
  { id: "saved", label: "Wishlist & carts", icon: Heart },
  { id: "support", label: "Support", icon: MessageCircle },
];

const SOURCE_LABEL = {
  signup: "Signed up",
  google: "Google sign-in",
  order: "Made at checkout",
  admin: "Added by admin",
};

const EVENT_LABEL = {
  page: "Opened a page",
  product: "Viewed a product",
  search: "Searched",
  checkout: "Opened checkout",
  add_cart: "Added to cart",
  remove_cart: "Removed from cart",
  checkout_phone: "Entered phone at checkout",
  signin: "Signed in",
  order: "Placed an order",
};

const EVENT_ICON = {
  page: Eye,
  product: Package,
  search: Search,
  checkout: ShoppingCart,
  add_cart: ShoppingCart,
  remove_cart: X,
  checkout_phone: Phone,
  signin: LogIn,
  order: PackageCheck,
};

function tone(status) {
  if (status === "delivered") return "green";
  if (status === "cancelled" || status === "returned") return "rose";
  if (status === "shipped" || status === "packed") return "indigo";
  if (status === "confirmed") return "amber";
  return "slate";
}

function paymentLabel(method) {
  if (method === "jazzcash") return "JazzCash";
  if (method === "easypaisa") return "EasyPaisa";
  if (method === "cod") return "COD";
  return method || "—";
}

function when(value, withTime = true) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
    timeZone: "Asia/Karachi",
  });
}

function ago(value) {
  if (!value) return "never";
  const mins = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 31) return `${days} day${days === 1 ? "" : "s"} ago`;
  return when(value, false);
}

function Empty({ children }) {
  return <p className="px-4 py-10 text-center text-sm text-slate-500">{children}</p>;
}

/** The profile photo, full size, over the page. Esc or a tap outside closes it. */
function PhotoViewer({ src, name, onClose }) {
  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${name || "Customer"} profile photo`}
      className="fixed inset-0 z-[80] grid place-items-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <figure className="relative" onClick={(event) => event.stopPropagation()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={`${name || "Customer"} profile photo`}
          referrerPolicy="no-referrer"
          className="max-h-[78vh] w-[min(80vw,420px)] rounded-3xl bg-white object-cover shadow-2xl ring-4 ring-white/80"
        />
        <figcaption className="mt-3 text-center text-sm font-semibold text-white">{name}</figcaption>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close photo"
          className="absolute -right-3 -top-3 grid h-10 w-10 cursor-pointer place-items-center rounded-full bg-white text-slate-700 shadow-lg hover:bg-slate-100"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </figure>
    </div>
  );
}

function InfoRow({ icon: Icon, children }) {
  return (
    <li className="flex min-w-0 items-start gap-2 text-sm text-slate-600">
      <Icon size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-indigo-500" />
      <span className="min-w-0 break-words">{children}</span>
    </li>
  );
}

export default function AdminUserDetailPage() {
  const params = useParams();
  const id = String(params?.id || "");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [data, setData] = useState(null);
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [blockBusy, setBlockBusy] = useState(false);
  const [tab, setTab] = useState("orders");
  const [photoOpen, setPhotoOpen] = useState(false);
  useAdminCrumb(data?.customer?.name || "");

  async function load({ nextStatus = status, nextPage = page, nextLimit = limit } = {}) {
    if (!id) return;
    setLoading(true);
    const paramsQs = new URLSearchParams({
      page: String(nextPage),
      limit: String(nextLimit),
    });
    if (nextStatus) paramsQs.set("status", nextStatus);
    try {
      setData(await adminFetch(`/admin/customers/${id}?${paramsQs}`));
      setError("");
    } catch (err) {
      setError(err.message);
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, page, limit, status]);

  useEffect(() => {
    if (!id) return undefined;
    let alive = true;
    adminFetch(`/admin/customers/${id}/profile`)
      .then((result) => {
        if (!alive) return;
        setProfile(result);
        setProfileError("");
      })
      .catch((err) => {
        if (alive) setProfileError(err.message);
      });
    return () => {
      alive = false;
    };
  }, [id]);

  async function toggleBlock() {
    const customer = data?.customer;
    if (!customer || customer.role === "admin") return;
    const nextBlocked = !customer.blocked;
    const who = customer.name || customer.email || "this user";
    const ok = await confirmAction(
      nextBlocked
        ? { title: "Block this user?", detail: who, content: "They will see the blacklist popup and cannot shop.", okText: "Block" }
        : { title: "Unblock this user?", detail: who, content: "They will be able to shop again.", okText: "Unblock", tone: "warning" }
    );
    if (!ok) return;
    setBlockBusy(true);
    setError("");
    try {
      const path = nextBlocked
        ? `/admin/customers/${customer.id}/block`
        : `/admin/customers/${customer.id}/unblock`;
      const result = await adminFetch(path, { method: "POST", body: JSON.stringify({}) });
      setData((prev) => (prev ? { ...prev, customer: result.customer || { ...customer, blocked: nextBlocked } } : prev));
      notify.success(nextBlocked ? `${who} blocked` : `${who} unblocked`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBlockBusy(false);
    }
  }

  if (loading && !data) {
    return <p className="text-sm text-slate-500">Loading user…</p>;
  }

  if (error && !data) {
    return (
      <div className="grid gap-3">
        <p className="text-sm text-rose-600">{error}</p>
        <Link href="/admin/users" className="text-sm font-semibold text-indigo-600 hover:underline">
          ← Back to users
        </Link>
      </div>
    );
  }

  const customer = data.customer;
  const summary = data.summary || {};
  const account = profile?.account || {};
  const visits = profile?.visits || {};
  const games = profile?.games || {};
  const wa = whatsappChatUrl(customer.phone);
  const counts = {
    orders: summary.orderCount || 0,
    visits: visits.total || 0,
    activity: profile?.activity?.length || 0,
    games: (games.history?.length || 0) + (profile?.loyalty?.length || 0),
    saved: (profile?.wishlist?.length || 0) + (profile?.carts?.length || 0),
    support: profile?.support?.length || 0,
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:gap-5">
      {photoOpen && customer.avatarUrl ? (
        <PhotoViewer src={customer.avatarUrl} name={customer.name} onClose={() => setPhotoOpen(false)} />
      ) : null}

      <div className="flex items-center justify-between gap-2">
        <Link
          href="/admin/users"
          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          Users
        </Link>
        {customer.role !== "admin" ? (
          <AdminButton
            type="button"
            variant={customer.blocked ? "secondary" : "danger"}
            className="inline-flex h-10 items-center gap-1.5 text-sm"
            disabled={blockBusy}
            onClick={toggleBlock}
          >
            {customer.blocked ? <ShieldOff size={15} aria-hidden="true" /> : <Ban size={15} aria-hidden="true" />}
            {blockBusy ? "Saving…" : customer.blocked ? "Unblock" : "Block user"}
          </AdminButton>
        ) : null}
      </div>

      {/* Profile */}
      <Card className="overflow-hidden">
        <div className="h-20 bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 sm:h-24" aria-hidden="true" />
        <div className="flex flex-col gap-4 px-4 pb-4 sm:flex-row sm:items-end sm:px-5">
          <button
            type="button"
            onClick={() => customer.avatarUrl && setPhotoOpen(true)}
            disabled={!customer.avatarUrl}
            aria-label={customer.avatarUrl ? "View profile photo" : "No profile photo"}
            title={customer.avatarUrl ? "View photo" : "No photo yet"}
            className={cn("-mt-12 w-fit shrink-0 rounded-full sm:-mt-14", customer.avatarUrl && "cursor-zoom-in transition hover:scale-[1.03]")}
          >
            <CustomerAvatar src={customer.avatarUrl} name={customer.name || customer.email} size={112} className="ring-4 shadow-lg" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="break-words text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">{customer.name || "Customer"}</h1>
              <Badge tone={customer.role === "admin" ? "indigo" : "slate"}>{customer.role}</Badge>
              {customer.blocked ? <Badge tone="rose">Blocked</Badge> : <Badge tone="green">Active</Badge>}
              {customer.role !== "admin" ? (
                <Badge tone={account.emailVerified ? "green" : "amber"}>{account.emailVerified ? "Email verified" : "Email not verified"}</Badge>
              ) : null}
              {account.google ? <Badge tone="indigo">Google</Badge> : null}
            </div>
            <p className="mt-0.5 text-sm text-slate-500">
              {SOURCE_LABEL[account.source] || "Signed up"} {ago(customer.createdAt)} · last seen {ago(visits.lastAt)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {customer.phone ? (
              <a
                href={`tel:${customer.phone.replace(/[^\d+]/g, "")}`}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                <Phone size={15} aria-hidden="true" /> Call
              </a>
            ) : null}
            {wa ? (
              <a
                href={wa}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-sm font-semibold text-white hover:bg-emerald-500"
              >
                <MessageCircle size={15} aria-hidden="true" /> WhatsApp
              </a>
            ) : null}
            {customer.email ? (
              <a
                href={`mailto:${customer.email}`}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Mail size={15} aria-hidden="true" /> Email
              </a>
            ) : null}
          </div>
        </div>
        <ul className="grid grid-cols-1 gap-2 border-t border-slate-100 px-4 py-3 sm:grid-cols-2 sm:px-5 xl:grid-cols-4">
          <InfoRow icon={Mail}>{customer.email || "No email"}</InfoRow>
          <InfoRow icon={Phone}>{customer.phone || "No phone"}</InfoRow>
          <InfoRow icon={CalendarDays}>Joined {when(customer.createdAt, false)}</InfoRow>
          <InfoRow icon={MapPin}>
            {account.addresses?.length
              ? account.addresses.map((a) => [a.label, a.address, a.city].filter(Boolean).join(", ")).join(" · ")
              : "No saved address"}
          </InfoRow>
        </ul>
      </Card>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        <StatCard
          icon={Package}
          label="Orders"
          value={summary.orderCount || 0}
          hint={`${summary.cancelledCount || 0} cancelled · ${
            summary.orderCount ? Math.round(((summary.cancelledCount || 0) / summary.orderCount) * 100) : 0
          }% cancel rate`}
          tone="indigo"
          onClick={() => setTab("orders")}
        />
        <StatCard
          icon={Banknote}
          label="Revenue"
          value={formatMoney(summary.revenue)}
          hint={`${summary.deliveredCount || 0} delivered · avg ${formatMoney(summary.avgOrderValue)}`}
          tone="emerald"
          onClick={() => setTab("orders")}
        />
        <StatCard
          icon={Globe}
          label="Visits"
          value={profile ? visits.total || 0 : "…"}
          hint={profile ? `${visits.pages || 0} pages · ${visits.devices || 0} device${visits.devices === 1 ? "" : "s"}` : "Loading…"}
          tone="sky"
          onClick={() => setTab("visits")}
        />
        <StatCard
          icon={Coins}
          label="Game credits"
          value={profile ? formatMoney(games.balance || 0) : "…"}
          hint={profile ? `${games.wins || 0} wins · ${formatMoney(games.spent || 0)} used` : "Loading…"}
          tone="amber"
          onClick={() => setTab("games")}
        />
      </div>

      {profileError ? <p className="text-sm text-rose-600">{profileError}</p> : null}

      <Card className="p-1.5">
        <div role="tablist" aria-label="User details" className="flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {TABS.map((item) => {
            const on = tab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setTab(item.id)}
                className={cn(
                  "inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition",
                  on ? "bg-indigo-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
                )}
              >
                <Icon size={16} aria-hidden="true" className={on ? "text-white" : "text-indigo-500"} />
                {item.label}
                <span className={cn("min-w-6 rounded-full px-1.5 py-0.5 text-center text-[11px] font-bold tabular-nums", on ? "bg-white/20" : "bg-slate-100 text-slate-600")}>
                  {counts[item.id]}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      {tab === "orders" ? (
        <>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.2fr_1fr]">
            <UserOrdersTrendChart data={data.salesByDay || []} />
            <StatusPieChart data={data.ordersByStatus || []} />
          </div>

          <Card>
            <CardHeader
              title="Order history"
              description="Every order linked to this account or its phone"
              action={
                <AdminSelect
                  className="w-36 sm:w-44"
                  aria-label="Order status"
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All statuses</option>
                  {STATUSES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </AdminSelect>
              }
            />
            <ul data-list-top className="grid scroll-mt-16 grid-cols-1 divide-y divide-slate-100">
              {(data.orders?.items || []).map((order) => (
                <li key={order.id}>
                  <Link
                    href={`/admin/orders?q=${encodeURIComponent(order.orderNumber)}`}
                    className="flex items-start justify-between gap-3 px-3 py-3 transition hover:bg-slate-50 sm:px-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">{order.orderNumber}</p>
                      <p className="text-xs text-slate-500">
                        {when(order.createdAt)} · {order.customer?.city || "—"} · {paymentLabel(order.payment?.method)}
                      </p>
                      <p className="mt-1 line-clamp-2 text-sm text-slate-600">
                        {(order.items || []).map((item) => `${item.qty} × ${item.title}`).join(", ")}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold tabular-nums">{formatMoney(order.total)}</p>
                      <Badge tone={tone(order.status)}>{order.status}</Badge>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            {!data.orders?.items?.length ? <Empty>No orders match this filter.</Empty> : null}
            {data.orders ? (
              <Pagination
                page={data.orders.page}
                pages={data.orders.pages}
                total={data.orders.total}
                limit={limit}
                onPageChange={setPage}
                onLimitChange={(next) => {
                  setLimit(next);
                  setPage(1);
                }}
              />
            ) : null}
          </Card>
        </>
      ) : null}

      {tab === "visits" ? (
        <Card>
          <CardHeader
            title="Visits"
            description={
              visits.total
                ? `First visit ${when(visits.firstAt, false)} · last ${ago(visits.lastAt)}`
                : "Visits while signed in to this account"
            }
          />
          {!profile ? <Empty>Loading…</Empty> : null}
          {profile && !visits.items?.length ? <Empty>No signed-in visits yet.</Empty> : null}
          <ul className="divide-y divide-slate-100">
            {(visits.items || []).map((visit) => {
              const DeviceIcon = visit.device === "mobile" || visit.device === "tablet" ? Smartphone : Laptop;
              return (
                <li key={visit.id}>
                  <Link
                    href={`/admin/visitors/${encodeURIComponent(visit.visitorId)}`}
                    className="flex items-start gap-3 px-3 py-3 transition hover:bg-slate-50 sm:px-4"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-sky-100 text-sky-600">
                      <DeviceIcon size={18} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900">
                        {when(visit.startedAt)}
                        <span className="font-normal text-slate-500"> · {visit.pages} page{visit.pages === 1 ? "" : "s"}</span>
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {[visit.device, visit.os, visit.browser].filter(Boolean).join(" · ") || "Device unknown"}
                        {visit.city ? ` · ${visit.city}` : ""}
                        {visit.source ? ` · from ${visit.source}` : ""}
                      </p>
                      {visit.landing ? <p className="truncate text-xs text-slate-400">Landed on {visit.landing}</p> : null}
                    </div>
                    <span className="shrink-0 text-xs text-slate-400">{ago(visit.at)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}

      {tab === "activity" ? (
        <Card>
          <CardHeader title="Recent activity" description="What they looked at, searched and added (last 90 days)" />
          {!profile ? <Empty>Loading…</Empty> : null}
          {profile && !profile.activity?.length ? <Empty>No activity recorded yet.</Empty> : null}
          <ol className="relative px-3 py-2 sm:px-4">
            {(profile?.activity || []).map((event) => {
              const Icon = EVENT_ICON[event.type] || Clock;
              return (
                <li key={event.id} className="relative flex gap-3 py-2.5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-indigo-50 text-indigo-600 ring-4 ring-white">
                    <Icon size={15} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-slate-800">
                      <span className="font-semibold">{EVENT_LABEL[event.type] || event.type}</span>
                      {event.query ? <> · “{event.query}”</> : null}
                      {event.title ? <> · {event.title}</> : null}
                      {event.qty ? <> · ×{event.qty}</> : null}
                      {event.value ? <> · {formatMoney(event.value)}</> : null}
                    </p>
                    <p className="truncate text-xs text-slate-400">
                      {when(event.at)}
                      {event.path ? ` · ${event.path}` : ""}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </Card>
      ) : null}

      {tab === "games" ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader
              title="Games"
              description={`Earned ${formatMoney(games.earned || 0)} · used ${formatMoney(games.spent || 0)} · ${formatMoney(games.balance || 0)} left`}
            />
            <div className="grid gap-3 p-3 sm:p-4">
              {(games.best || []).map((game) => (
                <div key={game.slug} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <Trophy size={16} aria-hidden="true" className="text-amber-500" /> {game.name}
                    </p>
                    <span className="text-xs font-semibold text-slate-500">
                      Best stage {game.best} / {game.stages}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-5 gap-1" aria-hidden="true">
                    {Array.from({ length: game.stages }, (_, i) => (
                      <span key={i} className={cn("h-2 rounded-full", i < game.best ? "bg-amber-400" : "bg-slate-200")} />
                    ))}
                  </div>
                </div>
              ))}
              {!profile ? <Empty>Loading…</Empty> : null}
            </div>
            <ul className="divide-y divide-slate-100 border-t border-slate-100">
              {(games.history || []).map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 px-3 py-2.5 sm:px-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800">
                      {row.kind === "earn"
                        ? `Won ${row.game}${row.stage ? ` · stage ${row.stage}` : ""}`
                        : row.kind === "spend"
                          ? `Used on ${row.orderNumber || "an order"}`
                          : `Given back${row.orderNumber ? ` from ${row.orderNumber}` : ""}`}
                    </p>
                    <p className="text-xs text-slate-400">
                      {when(row.createdAt)}
                      {row.kind !== "spend" && row.expiresAt ? ` · ${row.expired ? "expired" : "expires"} ${when(row.expiresAt, false)}` : ""}
                    </p>
                  </div>
                  <span className={cn("shrink-0 text-sm font-semibold tabular-nums", row.amount < 0 ? "text-rose-600" : "text-emerald-600")}>
                    {row.amount < 0 ? "−" : "+"}
                    {formatMoney(Math.abs(row.amount))}
                  </span>
                </li>
              ))}
            </ul>
            {profile && !games.history?.length ? <Empty>No games played for credits yet.</Empty> : null}
          </Card>

          <Card>
            <CardHeader title="Returning-customer rewards" description="Earned from delivered orders, used at checkout" />
            {profile && !profile.loyalty?.length ? <Empty>No rewards yet.</Empty> : null}
            <ul className="divide-y divide-slate-100">
              {(profile?.loyalty || []).map((row) => (
                <li key={row.id} className="flex items-center gap-3 px-3 py-3 sm:px-4">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-fuchsia-100 text-fuchsia-600">
                    <Gift size={18} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-800">
                      {row.percent}% off (up to {formatMoney(row.maxAmount)})
                    </p>
                    <p className="text-xs text-slate-500">
                      Earned on {row.earnedFrom || "—"}
                      {row.usedOn ? ` · used on ${row.usedOn} (−${formatMoney(row.amount)})` : ` · valid until ${when(row.expiresAt, false)}`}
                    </p>
                  </div>
                  <Badge tone={row.status === "used" ? "green" : row.status === "available" ? "indigo" : row.status === "reserved" ? "amber" : "slate"}>
                    {row.status}
                  </Badge>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      ) : null}

      {tab === "saved" ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader title="Wishlist" description="Saved for later — a good list for a WhatsApp offer" />
            {profile && !profile.wishlist?.length ? <Empty>Nothing saved.</Empty> : null}
            <ul className="divide-y divide-slate-100">
              {(profile?.wishlist || []).map((item) => (
                <li key={item.id}>
                  <Link href={`/admin/products/${item.id}`} className="flex items-center gap-3 px-3 py-2.5 transition hover:bg-slate-50 sm:px-4">
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.image} alt="" className="h-11 w-11 shrink-0 rounded-lg bg-slate-100 object-cover" />
                    ) : (
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400">
                        <Package size={18} aria-hidden="true" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-800">{item.title}</span>
                      <span className="block text-xs text-slate-500">
                        {formatMoney(item.price)} · {!item.live ? "hidden from store" : item.stock > 0 ? `${item.stock} in stock` : "out of stock"}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <CardHeader title="Carts" description="Carts on this account, newest first" />
            {profile && !profile.carts?.length ? <Empty>No carts.</Empty> : null}
            <ul className="divide-y divide-slate-100">
              {(profile?.carts || []).map((cart) => (
                <li key={cart.id} className="px-3 py-3 sm:px-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800">
                      <ShoppingCart size={16} aria-hidden="true" className="text-indigo-500" />
                      {cart.itemCount} item{cart.itemCount === 1 ? "" : "s"}
                    </p>
                    <Badge tone={cart.status === "converted" ? "green" : cart.checkoutAt ? "amber" : "slate"}>
                      {cart.status === "converted" ? "Bought" : cart.checkoutAt ? "Left at checkout" : cart.status}
                    </Badge>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                    {cart.items.map((item) => `${item.qty} × ${item.title}`).join(", ") || "—"}
                  </p>
                  <p className="text-xs text-slate-400">Last active {ago(cart.lastSeenAt)}</p>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      ) : null}

      {tab === "support" ? (
        <Card>
          <CardHeader title="Support chats" description="Chats started with this phone number" />
          {profile && !profile.support?.length ? <Empty>No support chats.</Empty> : null}
          <ul className="divide-y divide-slate-100">
            {(profile?.support || []).map((thread) => (
              <li key={thread.id}>
                <Link href={`/admin/support?thread=${thread.id}`} className="flex items-center gap-3 px-3 py-3 transition hover:bg-slate-50 sm:px-4">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-100 text-emerald-600">
                    <MessageCircle size={18} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-800">{thread.lastPreview || "No messages yet"}</span>
                    <span className="block text-xs text-slate-500">{when(thread.lastMessageAt)}</span>
                  </span>
                  {thread.unreadAdmin ? <Badge tone="rose">{thread.unreadAdmin} new</Badge> : null}
                  <Badge tone={thread.status === "open" ? "amber" : "slate"}>{thread.status}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}
