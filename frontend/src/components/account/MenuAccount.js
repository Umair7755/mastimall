"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  ChevronRight,
  Heart,
  History,
  Loader2,
  LogOut,
  PackageSearch,
  Settings,
  Trash2,
  UserRound,
} from "lucide-react";
import { apiFetch } from "@/lib/browser";
import { formatPkr } from "@/lib/format";
import { normalizePhone } from "@/lib/phone";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { cn } from "@/lib/cn";

function initials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/** Round profile photo, or the customer's initials when there is no photo. */
export function UserAvatar({ customer, size = 56, className }) {
  const [broken, setBroken] = useState("");
  const src = customer?.avatar && broken !== customer.avatar ? customer.avatar : "";
  const letters = initials(customer?.name);
  return (
    <span
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-sun via-[#ffb703] to-[#fb8500] font-display font-semibold text-ink ring-2 ring-white shadow-md",
        className
      )}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          className="h-full w-full object-cover"
          referrerPolicy="no-referrer"
          onError={() => setBroken(src)}
        />
      ) : letters ? (
        letters
      ) : (
        <UserRound style={{ width: size * 0.5, height: size * 0.5 }} aria-hidden="true" />
      )}
    </span>
  );
}

/** Square-crop and shrink a picked photo to a small JPEG, so it is quick to save and load. */
function shrinkPhoto(file, size = 256) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) {
      reject(new Error("Please choose a photo."));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(
        img,
        (img.naturalWidth - side) / 2,
        (img.naturalHeight - side) / 2,
        side,
        side,
        0,
        0,
        size,
        size
      );
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This photo could not be opened. Try another one."));
    };
    img.src = url;
  });
}

/** Avatar with a camera button to change the photo (and remove an uploaded one). */
export function AvatarEditor({ customer, onChange, size = 72, onDark = false }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const uploaded = String(customer?.avatar || "").startsWith("data:");

  async function save(avatar) {
    setBusy(true);
    setProblem("");
    try {
      const data = await apiFetch("/auth/me/avatar", { method: "PATCH", body: JSON.stringify({ avatar }) });
      onChange?.(data.customer);
    } catch (err) {
      setProblem(err.message || "Could not save the photo.");
    } finally {
      setBusy(false);
    }
  }

  async function onPick(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      await save(await shrinkPhoto(file));
    } catch (err) {
      setProblem(err.message);
    }
  }

  return (
    <div className="flex flex-col items-center">
      <div className="relative">
        <UserAvatar customer={customer} size={size} />
        {busy ? (
          <span className="absolute inset-0 grid place-items-center rounded-full bg-ink/40">
            <Loader2 className="size-6 animate-spin text-white" aria-hidden="true" />
          </span>
        ) : null}
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          className="absolute -bottom-0.5 -right-0.5 grid size-7 place-items-center rounded-full bg-ink text-white shadow-md ring-2 ring-white transition hover:scale-105 disabled:opacity-60"
          aria-label="Change profile photo"
        >
          <Camera className="size-3.5" aria-hidden="true" />
        </button>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onPick} />
      </div>
      {uploaded ? (
        <button
          type="button"
          onClick={() => save("")}
          disabled={busy}
          className={cn(
            "mt-1.5 inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold",
            onDark ? "text-white/80 hover:text-white" : "text-ink-muted hover:text-rose-600"
          )}
        >
          <Trash2 className="size-3" aria-hidden="true" />
          {onDark ? "Remove" : "Remove photo"}
        </button>
      ) : null}
      {problem ? <p className={cn("mt-1 max-w-48 text-center text-[11px] font-semibold", onDark ? "text-rose-200" : "text-rose-600")}>{problem}</p> : null}
    </div>
  );
}

const STATUS = {
  new: { label: "Placed", tone: "bg-sky-50 text-sky-700" },
  confirmed: { label: "Confirmed", tone: "bg-indigo-50 text-indigo-700" },
  packed: { label: "Packed", tone: "bg-indigo-50 text-indigo-700" },
  shipped: { label: "On the way", tone: "bg-amber-50 text-amber-700" },
  delivered: { label: "Delivered", tone: "bg-emerald-50 text-emerald-700" },
  cancelled: { label: "Cancelled", tone: "bg-rose-50 text-rose-700" },
  returned: { label: "Returned", tone: "bg-rose-50 text-rose-700" },
};

function statusOf(status) {
  return STATUS[status] || { label: String(status || "Placed"), tone: "bg-slate-100 text-slate-700" };
}

function orderHref(order, customer) {
  const number = encodeURIComponent(order.orderNumber);
  return customer?.phone ? `/order/${number}?phone=${encodeURIComponent(customer.phone)}` : `/order/${number}`;
}

function QuickLink({ href, icon: Icon, label, hint, onClick }) {
  const body = (
    <>
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#f6f1e7] text-ink">
        <Icon className="size-[18px]" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block text-sm font-semibold text-ink">{label}</span>
        {hint ? <span className="block truncate text-xs text-ink-muted">{hint}</span> : null}
      </span>
      <ChevronRight className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
    </>
  );
  const cls = "flex w-full items-center gap-3 rounded-2xl px-2 py-2 transition hover:bg-[#faf6ee]";
  return href ? (
    <Link href={href} onClick={onClick} className={cls}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {body}
    </button>
  );
}

/** Sign in right inside the menu: Google, or phone/email + password. */
function MenuSignIn({ onSignedIn, onNavigate }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const id = identifier.trim();
    if (!id || !password) {
      setError("Enter your phone or email and password.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await apiFetch("/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier: id.includes("@") ? id.toLowerCase() : normalizePhone(id), password }),
      });
      setPassword("");
      await onSignedIn();
    } catch (err) {
      setError(err.message || "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-black/5">
      <div className="flex items-center gap-3">
        <UserAvatar customer={null} size={44} />
        <div className="min-w-0">
          <p className="font-display text-lg font-semibold text-ink">Sign in</p>
          <p className="text-xs text-ink-muted">See your orders, saved details and rewards.</p>
        </div>
      </div>

      <div className="mt-4">
        <GoogleButton onSignedIn={onSignedIn} />
      </div>

      <div className="my-3 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={submit} className="grid gap-2.5" noValidate>
        <input
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
          placeholder="Phone or email"
          autoComplete="username"
          inputMode="email"
          className="h-11 w-full rounded-xl border border-line bg-[#fbf9f5] px-3.5 text-sm text-ink outline-none focus:border-ink/40 focus:bg-white"
        />
        <input
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Password"
          type="password"
          autoComplete="current-password"
          className="h-11 w-full rounded-xl border border-line bg-[#fbf9f5] px-3.5 text-sm text-ink outline-none focus:border-ink/40 focus:bg-white"
        />
        {error ? <p className="text-xs font-semibold text-rose-600">{error}</p> : null}
        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-ink text-sm font-semibold text-white transition hover:bg-ink/90 disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          Sign in
        </button>
      </form>
      <p className="mt-3 text-center text-xs text-ink-muted">
        New here or forgot password?{" "}
        <Link href="/account" onClick={onNavigate} className="font-semibold text-ink underline underline-offset-2">
          Open account page
        </Link>
      </p>
    </div>
  );
}

function MenuSkeleton() {
  return (
    <div className="animate-pulse rounded-3xl bg-white p-4 shadow-sm ring-1 ring-black/5">
      <div className="flex items-center gap-3">
        <span className="size-14 rounded-full bg-[#efe9dd]" />
        <span className="grid flex-1 gap-2">
          <span className="h-4 w-2/3 rounded bg-[#efe9dd]" />
          <span className="h-3 w-1/2 rounded bg-[#efe9dd]" />
        </span>
      </div>
    </div>
  );
}

/**
 * The menu's Account panel.
 * customer: undefined while loading, null when signed out.
 */
export function MenuAccount({ customer, orders, onCustomer, reload, onNavigate, onShowHistory }) {
  const [leaving, setLeaving] = useState(false);

  if (customer === undefined) return <MenuSkeleton />;
  if (!customer) return <MenuSignIn onSignedIn={reload} onNavigate={onNavigate} />;

  async function logout() {
    setLeaving(true);
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {
      // Signed out on this device anyway.
    }
    setLeaving(false);
    onCustomer(null);
  }

  const list = orders || [];
  const active = list.filter((order) => !["delivered", "cancelled", "returned"].includes(order.status)).length;

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
      <div className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-black/5">
        <div className="bg-gradient-to-br from-[#fff4d6] via-[#fff9ec] to-white px-4 pb-4 pt-5">
          <div className="flex items-center gap-4">
            <AvatarEditor customer={customer} onChange={onCustomer} size={72} />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Signed in</p>
              <p className="truncate font-display text-xl font-semibold text-ink">{customer.name || "Masti friend"}</p>
              {customer.email ? <p className="truncate text-xs text-ink-muted">{customer.email}</p> : null}
              {customer.phone ? <p className="truncate text-xs text-ink-muted">{customer.phone}</p> : null}
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-white/80 px-3 py-2 ring-1 ring-black/5">
              <p className="font-display text-lg font-semibold tabular-nums text-ink">{orders ? list.length : "…"}</p>
              <p className="text-[11px] text-ink-muted">Orders</p>
            </div>
            <div className="rounded-2xl bg-white/80 px-3 py-2 ring-1 ring-black/5">
              <p className="font-display text-lg font-semibold tabular-nums text-ink">{orders ? active : "…"}</p>
              <p className="text-[11px] text-ink-muted">In progress</p>
            </div>
          </div>
        </div>
        <div className="grid gap-0.5 p-2">
          <QuickLink
            icon={History}
            label="Order history"
            hint={list.length ? `Last: ${list[0].orderNumber} · ${statusOf(list[0].status).label}` : "No orders yet"}
            onClick={onShowHistory}
          />
          <QuickLink href="/wishlist" icon={Heart} label="Wishlist" hint="Saved for later" onClick={onNavigate} />
          <QuickLink href="/track" icon={PackageSearch} label="Track an order" onClick={onNavigate} />
          <QuickLink href="/account" icon={Settings} label="Profile & password" hint="Name, phone, rewards" onClick={onNavigate} />
        </div>
      </div>
      <button
        type="button"
        onClick={logout}
        disabled={leaving}
        className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-white text-sm font-semibold text-rose-600 shadow-sm ring-1 ring-black/5 transition hover:bg-rose-50 disabled:opacity-60"
      >
        {leaving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <LogOut className="size-4" aria-hidden="true" />}
        Sign out
      </button>
    </div>
  );
}

/** First product photo of an order; a box icon when there is none or it fails to load. */
function OrderThumb({ src }) {
  const [failed, setFailed] = useState("");
  const show = src && failed !== src;
  return (
    <span className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#f6f1e7]">
      <PackageSearch className="size-5 text-ink-muted" aria-hidden="true" />
      {show ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(src)}
          className="absolute inset-0 h-full w-full bg-white object-cover"
        />
      ) : null}
    </span>
  );
}

/** The menu's History panel: the signed-in customer's orders, newest first. */
export function MenuHistory({ customer, orders, onNavigate }) {
  if (customer === undefined || (customer && !orders)) return <MenuSkeleton />;
  const list = orders || [];
  if (!list.length) {
    return (
      <div className="rounded-3xl bg-white p-5 text-center shadow-sm ring-1 ring-black/5">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#f6f1e7] text-ink">
          <History className="size-5" aria-hidden="true" />
        </span>
        <p className="mt-3 font-display text-lg font-semibold text-ink">No orders yet</p>
        <p className="mt-1 text-sm text-ink-muted">Your orders will show up here.</p>
      </div>
    );
  }
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2.5">
      <p className="px-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">
        {list.length} order{list.length === 1 ? "" : "s"}
      </p>
      {list.map((order) => {
        const status = statusOf(order.status);
        const first = order.items?.[0];
        const more = Math.max(0, (order.items?.length || 0) - 1);
        return (
          <Link
            key={order.orderNumber}
            href={orderHref(order, customer)}
            onClick={onNavigate}
            className="flex w-full min-w-0 items-center gap-3 overflow-hidden rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/5 transition hover:ring-ink/20"
          >
            <OrderThumb src={first?.image} />
            <span className="min-w-0 flex-1">
              <span className="flex min-w-0 items-center justify-between gap-2">
                <span className="truncate font-display text-sm font-semibold text-ink">{order.orderNumber}</span>
                <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold", status.tone)}>{status.label}</span>
              </span>
              <span className="mt-0.5 block truncate text-xs text-ink-muted">
                {first?.title || "Order"}
                {more ? ` + ${more} more` : ""}
              </span>
              <span className="mt-0.5 flex items-center justify-between gap-2 text-xs">
                <span className="text-ink-muted">
                  {order.createdAt
                    ? new Date(order.createdAt).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" })
                    : ""}
                </span>
                <span className="font-semibold tabular-nums text-ink">{formatPkr(order.total)}</span>
              </span>
            </span>
          </Link>
        );
      })}
    </div>
  );
}
