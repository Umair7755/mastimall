"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Ban, Phone, Trash2 } from "@/components/icons";
import {
  AdminButton,
  AdminSelect,
  Badge,
  Card,
  FilterBar,
  PageHeader,
  Pagination,
  StatCard,
} from "@/components/admin/ui";
import { adminFetch } from "@/lib/admin";
import { CustomerAvatar, CustomerLink } from "@/components/admin/CustomerAvatar";
import { ALL_TIME, DateRangeFilter, applyRange, rangeFromSearch } from "@/components/admin/DateRangeFilter";
import { refreshAdminBadges } from "@/lib/adminEvents";
import { cn } from "@/lib/cn";
import { confirmAction, notify } from "@/components/admin/dialogs";

function formatWhen(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString("en-PK", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

function storeBaseUrl() {
  // Prefer the domain the admin is actually on — avoids bad Vercel placeholders.
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin.replace(/\/$/, "");
  }
  const fromEnv = String(process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
  if (fromEnv && !/placeholder/i.test(fromEnv)) return fromEnv;
  return "https://mastimall.pk";
}

function cartResumeUrl(cart) {
  const token = String(cart?.resumeToken || "").trim();
  if (!token) return `${storeBaseUrl()}/cart`;
  return `${storeBaseUrl()}/cart?resume=${encodeURIComponent(token)}`;
}

function whatsappHref(phone, cart) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length < 10) return null;
  const pk = digits.startsWith("92") ? digits : digits.replace(/^0/, "92");
  const name = String(cart.contact?.name || "").trim();
  const lines = (cart.items || []).slice(0, 6).map((item) => `• ${item.title} (×${item.qty})`);
  const more =
    (cart.items || []).length > 6 ? `\n• …and ${(cart.items || []).length - 6} more` : "";
  const itemBlock = lines.length ? `\n\n${lines.join("\n")}${more}` : "";
  const greeting = name ? `Assalam o Alaikum ${name},` : "Assalam o Alaikum,";
  const resumeUrl = cartResumeUrl(cart);
  const text = encodeURIComponent(
    `${greeting}

Masti Mall se khush aamdeed.

Aap ne yeh cheezein apni cart mein add ki thin:${itemBlock}

Apni cart yahan se kholen (items wahan mil jayengi):
${resumeUrl}

Agar aap chahein to hum aapke liye order complete karne mein madad kar sakte hain — aur ek chhoti si discount bhi offer kar sakte hain.

Jawab dein, hum khushi se guide karenge.

Shukriya,
Masti Mall Team`
  );
  return `https://wa.me/${pk}?text=${text}`;
}

function AdminCartsPageInner() {
  const searchParams = useSearchParams();
  const initialKind = ["abandoned", "open", "all"].includes(searchParams.get("kind"))
    ? searchParams.get("kind")
    : "abandoned";
  const [q, setQ] = useState(() => searchParams.get("q") || "");
  const [kind, setKind] = useState(initialKind);
  const [range, setRange] = useState(() => rangeFromSearch(searchParams, ALL_TIME));
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");

  async function load({
    nextQ = q,
    nextKind = kind,
    nextRange = range,
    nextPage = page,
    nextLimit = limit,
    silent = false,
  } = {}) {
    if (!silent) setLoading(true);
    const params = new URLSearchParams({
      page: String(nextPage),
      limit: String(nextLimit),
      kind: nextKind,
      _t: String(Date.now()),
    });
    if (nextQ) params.set("q", nextQ);
    applyRange(params, nextRange);
    try {
      setData(await adminFetch(`/admin/carts?${params}`));
      setError("");
    } catch (err) {
      if (!silent) setError(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, limit, kind, range]);

  useEffect(() => {
    const POLL_MS = 8000;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      load({ silent: true });
    }, POLL_MS);
    const onFocus = () => load({ silent: true });
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, limit, kind, q, range]);

  function search(event) {
    event.preventDefault();
    setPage(1);
    load({ nextPage: 1 });
  }

  async function removeCart(cart) {
    const who = cart.contact?.name || cart.contact?.phone || (cart.registered ? "registered shopper" : "guest shopper");
    const ok = await confirmAction({
      title: "Remove this cart?",
      detail: `${who} · ${cart.itemCount || 0} item(s)`,
      content: "This only clears the saved cart entry from admin. It cannot be undone.",
      okText: "Remove",
    });
    if (!ok) return;
    setBusyId(cart.id);
    setError("");
    try {
      await adminFetch(`/admin/carts/${cart.id}`, { method: "DELETE" });
      setData((prev) => {
        if (!prev) return prev;
        const items = (prev.items || []).filter((row) => row.id !== cart.id);
        return { ...prev, items, total: Math.max(0, (prev.total || 1) - 1) };
      });
      refreshAdminBadges();
      notify.success("Cart removed");
      await load({ silent: true });
    } catch (err) {
      setError(err.message || "Could not remove cart");
    } finally {
      setBusyId("");
    }
  }

  async function blockShopper(cart) {
    const who = cart.contact?.name || cart.contact?.phone || (cart.registered ? "registered shopper" : "guest shopper");
    const ok = await confirmAction({
      title: "Block this shopper from the store?",
      detail: who,
      content: "They will see the blacklist popup and cannot shop. Guests are matched by their browser cart id, plus phone and email when known.",
      okText: "Block shopper",
    });
    if (!ok) return;
    setBusyId(`block-${cart.id}`);
    setError("");
    try {
      await adminFetch(`/admin/carts/${cart.id}/block`, { method: "POST", body: JSON.stringify({}) });
      notify.success(`${who} blocked`);
      await load({ silent: true });
    } catch (err) {
      setError(err.message || "Could not block shopper");
    } finally {
      setBusyId("");
    }
  }

  const summary = data?.summary || { open: 0, abandoned: 0, all: 0 };

  return (
    <div>
      <PageHeader
        title="Carts"
        description={
          range.from
            ? "Shoppers last active in these dates. Each number is people, not products."
            : "Each number is shoppers (people), not products. Tap a card to switch the list."
        }
        actions={
          <DateRangeFilter
            value={range}
            label="Last active"
            onChange={(next) => {
              setRange(next);
              setPage(1);
            }}
            className="w-full min-[420px]:w-56"
          />
        }
      />

      <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-3">
        {[
          { id: "abandoned", label: "Left without buying", value: summary.abandoned, hint: "Idle 2h+ with items still in cart", tone: "rose" },
          { id: "open", label: "Shopping now", value: summary.open, hint: "Active in the last 2 hours", tone: "amber" },
          { id: "all", label: "Total shoppers", value: summary.all, hint: "People with items in cart", tone: "indigo" },
        ].map((card) => (
          <StatCard
            key={card.id}
            label={card.label}
            value={card.value}
            hint={<span className="hidden sm:inline">{card.hint}</span>}
            tone={card.tone}
            active={kind === card.id}
            onClick={() => {
              setKind(card.id);
              setPage(1);
            }}
          />
        ))}
      </div>

      <Card className="mb-4 p-3">
        <FilterBar value={q} onChange={setQ} onSubmit={search} placeholder="Search name, phone, product…">
          <AdminSelect
            className="lg:w-56"
            aria-label="Cart type"
            value={kind}
            onChange={(e) => {
              setKind(e.target.value);
              setPage(1);
            }}
          >
            <option value="abandoned">Left without buying (2h+)</option>
            <option value="open">Shopping now</option>
            <option value="all">All shoppers with cart</option>
          </AdminSelect>
        </FilterBar>
      </Card>

      {error ? <p className="mb-3 text-sm text-rose-600">{error}</p> : null}
      {loading && !data ? <p className="text-sm text-slate-500">Loading carts…</p> : null}

      <div data-list-top className="grid scroll-mt-16 grid-cols-1 gap-3">
        {(data?.items || []).length ? (
          data.items.map((cart) => {
            const contactBits = [cart.contact?.name, cart.contact?.phone, cart.contact?.city, cart.contact?.email].filter(Boolean);
            const tel = String(cart.contact?.phone || "").replace(/[^\d+]/g, "");
            const wa = whatsappHref(cart.contact?.phone, cart);
            return (
              <Card key={cart.id} className="overflow-hidden">
                <div className="flex flex-col gap-3 border-b border-slate-100 px-3 py-3 sm:px-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                  <CustomerLink id={cart.accountId} className="shrink-0 rounded-full">
                    <CustomerAvatar src={cart.avatarUrl} name={cart.contact?.name} size={40} />
                  </CustomerLink>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <CustomerLink id={cart.accountId} className={cn("text-sm font-semibold text-slate-900", cart.accountId && "hover:underline")}>
                        {cart.contact?.name || (cart.registered ? "Registered shopper" : "Guest shopper")}
                      </CustomerLink>
                      <Badge tone={cart.kind === "abandoned" ? "rose" : "amber"}>
                        {cart.kind === "abandoned" ? "Left without buying" : "Shopping now"}
                      </Badge>
                      {cart.registered ? <Badge tone="indigo">Account</Badge> : <Badge tone="slate">Guest</Badge>}
                      {cart.checkoutAt ? (
                        <Badge tone="green">
                          Left at checkout
                        </Badge>
                      ) : null}
                    </div>
                    <p className="mt-1 break-words text-xs text-slate-500">
                      {contactBits.length ? contactBits.join(" · ") : "No phone/email yet — browsing only"}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Last active {formatWhen(cart.lastSeenAt)} · idle {cart.idleHours}h · {cart.itemCount} item
                      {cart.itemCount === 1 ? "" : "s"}
                    </p>
                  </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap lg:shrink-0">
                    {tel ? (
                      <a
                        href={`tel:${tel}`}
                        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-sm font-semibold text-white hover:bg-indigo-500 lg:h-9 lg:text-xs"
                      >
                        <Phone size={14} strokeWidth={2.25} aria-hidden="true" />
                        Call
                      </a>
                    ) : null}
                    {wa ? (
                      <a
                        href={wa}
                        target="_blank"
                        rel="noreferrer"
                        className={cn(
                          "inline-flex h-11 items-center justify-center rounded-lg bg-emerald-700 px-3 text-sm font-semibold text-white hover:bg-emerald-600 lg:h-9 lg:text-xs",
                          !cart.userId && !tel && "col-span-2"
                        )}
                      >
                        WhatsApp offer
                      </a>
                    ) : null}
                    {cart.userId ? (
                      <Link
                        href={`/admin/users/${cart.userId}`}
                        className={cn(
                          "inline-flex h-11 items-center justify-center rounded-lg bg-slate-100 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-200 lg:h-9 lg:text-xs",
                          !wa && "col-span-2"
                        )}
                      >
                        View user
                      </Link>
                    ) : null}
                    <AdminButton
                      type="button"
                      variant="secondary"
                      className="inline-flex h-9 items-center gap-1.5 border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                      disabled={busyId === `block-${cart.id}` || busyId === cart.id}
                      onClick={() => blockShopper(cart)}
                      title="Block shopper from store"
                    >
                      <Ban size={13} strokeWidth={2.25} aria-hidden="true" />
                      {busyId === `block-${cart.id}` ? "Blocking…" : "Block"}
                    </AdminButton>
                    <AdminButton
                      type="button"
                      variant="secondary"
                      className="inline-flex h-9 items-center gap-1.5 border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      disabled={busyId === cart.id || busyId === `block-${cart.id}`}
                      onClick={() => removeCart(cart)}
                      title="Remove cart entry"
                    >
                      <Trash2 size={13} strokeWidth={2.25} aria-hidden="true" />
                      {busyId === cart.id ? "Removing…" : "Remove"}
                    </AdminButton>
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {(cart.items || []).map((item) => (
                    <div key={`${cart.id}-${item.productId}`} className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                        {item.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={item.image} alt="" className="h-full w-full object-contain p-1" />
                        ) : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-900">{item.title || "Product"}</p>
                        <p className="truncate text-xs text-slate-500">
                          Qty {item.qty}
                          {item.slug ? ` · ${item.slug}` : ""}
                        </p>
                      </div>
                      {item.href ? (
                        <Link
                          href={item.href}
                          target="_blank"
                          className="inline-flex min-h-11 shrink-0 items-center px-2 text-xs font-semibold text-indigo-600 hover:underline lg:min-h-0 lg:px-0"
                        >
                          View
                        </Link>
                      ) : null}
                    </div>
                  ))}
                </div>
              </Card>
            );
          })
        ) : !loading ? (
          <Card className="px-4 py-10 text-center text-sm text-slate-500">
            No carts in this filter yet. Open carts appear when shoppers add items.
          </Card>
        ) : null}
      </div>

      {data ? (
        <Card className="mt-4">
          <Pagination
            page={data.page}
            pages={data.pages}
            total={data.total}
            limit={limit}
            onPageChange={setPage}
            onLimitChange={(next) => {
              setLimit(next);
              setPage(1);
            }}
          />
        </Card>
      ) : null}
    </div>
  );
}

export default function AdminCartsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading carts…</p>}>
      <AdminCartsPageInner />
    </Suspense>
  );
}
