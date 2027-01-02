"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Coins, Gamepad2, History, LogOut, Package, Save, UserRound } from "@/components/icons";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { OrderStatusTrack } from "@/components/order/OrderStatusTrack";
import { apiFetch } from "@/lib/browser";
import { trackPixel } from "@/lib/metaPixel";
import { formatPkr } from "@/lib/format";
import { isPkMobile, normalizePhone } from "@/lib/phone";
import { cn } from "@/lib/cn";
import { scrollToFirstError } from "@/lib/scrollToError";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { AvatarEditor } from "@/components/account/MenuAccount";
import { CodeStep, ForgotStep, readCodeStep, saveCodeStep, toCodeStep } from "@/components/account/EmailCode";

const ORDER_PAGE_SIZE = 4;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Server error codes → the form field they belong under. */
const AUTH_ERROR_FIELDS = {
  EMAIL_TAKEN: "email",
  PHONE_TAKEN: "phone",
  ACCOUNT_NOT_FOUND: "identifier",
  NO_PASSWORD: "identifier",
  BAD_IDENTIFIER: "identifier",
  WRONG_PASSWORD: "password",
};

function firstName(name) {
  const part = String(name || "").trim().split(/\s+/)[0];
  return part || "friend";
}

/** Play & Earn credits for the signed-in customer. Hidden if the server has no rewards yet. */
function CreditsCard() {
  const [summary, setSummary] = useState(null);
  useEffect(() => {
    let alive = true;
    apiFetch("/rewards/me")
      .then((data) => alive && setSummary(data))
      .catch(() => null);
    return () => {
      alive = false;
    };
  }, []);
  if (!summary || summary.settings?.enabled === false) return null;
  return (
    <Link
      href="/play"
      className="mt-3 flex items-center gap-3 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 via-white to-white p-3 shadow-soft transition hover:border-amber-300 sm:p-3.5"
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-300 text-amber-950 shadow-[0_3px_0_#d97706]">
        <Coins size={20} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-bold uppercase tracking-[0.12em] text-amber-700">Game credits</span>
        <span className="block font-display text-lg font-bold leading-tight text-ink">{formatPkr(summary.balance)}</span>
        <span className="block truncate text-xs text-ink-muted">
          This month {formatPkr(summary.monthEarned ?? 0)} of {formatPkr(summary.settings.monthlyCap ?? 200)} · use at checkout
        </span>
      </span>
      <span className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-brand px-3 text-sm font-semibold text-white">
        <Gamepad2 size={15} aria-hidden="true" />
        Play
      </span>
    </Link>
  );
}

export function AccountPanel() {
  const [mode, setMode] = useState("login");
  /** Waiting for the emailed code (sign-up or forgot password). */
  const [codeStep, setCodeStepState] = useState(null);
  const [customer, setCustomer] = useState(null);
  const [orders, setOrders] = useState([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [profileMsg, setProfileMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [openOrder, setOpenOrder] = useState("");
  const [orderPage, setOrderPage] = useState(1);
  const [form, setForm] = useState({ identifier: "", name: "", email: "", phone: "", password: "", confirm: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [errorCode, setErrorCode] = useState("");
  const authFormRef = useRef(null);
  const [newPassword, setNewPassword] = useState("");
  const [passwordMsg, setPasswordMsg] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [profile, setProfile] = useState({ name: "", phone: "" });

  const orderPages = Math.max(1, Math.ceil(orders.length / ORDER_PAGE_SIZE));
  const safeOrderPage = Math.min(orderPage, orderPages);
  const pageOrders = useMemo(() => {
    const start = (safeOrderPage - 1) * ORDER_PAGE_SIZE;
    return orders.slice(start, start + ORDER_PAGE_SIZE);
  }, [orders, safeOrderPage]);

  async function loadAccount() {
    const me = await apiFetch("/auth/me");
    setCustomer(me.customer);
    setProfile({ name: me.customer.name || "", phone: me.customer.phone || "" });
    try {
      const data = await apiFetch("/account/orders");
      setOrders(data.orders || []);
    } catch {
      setOrders([]);
    }
  }

  useEffect(() => {
    apiFetch("/auth/me")
      .then((data) => {
        setCustomer(data.customer);
        setProfile({ name: data.customer.name || "", phone: data.customer.phone || "" });
        return apiFetch("/account/orders");
      })
      .then((data) => {
        setOrders(data.orders || []);
        setOrderPage(1);
      })
      .catch(() => {
        setCustomer(null);
        setOrders([]);
        setOrderPage(1);
        // Back from the email app and the page reloaded: carry on with the code.
        setCodeStepState(readCodeStep());
        // "Create my free account" links open the sign-up form straight away.
        if (new URLSearchParams(window.location.search).get("new") === "1") setMode("register");
      })
      .finally(() => setReady(true));
  }, []);

  // Refresh order statuses on tab focus and when admin updates an order.
  useEffect(() => {
    function reloadOrders() {
      if (!customer) return;
      apiFetch("/account/orders")
        .then((data) => setOrders(data.orders || []))
        .catch(() => null);
    }
    function onFocus() {
      reloadOrders();
    }
    window.addEventListener("focus", onFocus);
    window.addEventListener("mastimall:orders-updated", reloadOrders);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("mastimall:orders-updated", reloadOrders);
    };
  }, [customer]);

  useEffect(() => {
    setOrderPage((current) => Math.min(current, Math.max(1, Math.ceil(orders.length / ORDER_PAGE_SIZE) || 1)));
  }, [orders.length]);

  function update(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => (current[name] ? { ...current, [name]: "" } : current));
  }

  function switchMode(next) {
    setMode(next);
    setError("");
    setErrorCode("");
    setFieldErrors({});
    // Carry what they typed across: a phone or email from login pre-fills sign-up, and back.
    setForm((current) => {
      if (next === "register" && current.identifier) {
        const id = current.identifier.trim();
        return id.includes("@") ? { ...current, email: current.email || id } : { ...current, phone: current.phone || id };
      }
      if (next === "login" && !current.identifier) {
        return { ...current, identifier: current.email || current.phone || "" };
      }
      return current;
    });
  }

  function setCodeStep(step) {
    saveCodeStep(step);
    setCodeStepState(step);
  }

  /** Signed in: go back to the page that needed it (e.g. /play), or show the account. */
  async function afterSignIn(isNew) {
    if (isNew) {
      trackPixel("CompleteRegistration");
      // The page may change right after this: give the event a moment to leave.
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
    const next = new URLSearchParams(window.location.search).get("next") || "";
    if (next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")) {
      window.location.assign(next);
      return;
    }
    await loadAccount();
    setCodeStepState(null);
    setMode("login");
  }

  function validateForm() {
    const errors = {};
    if (mode === "login") {
      const id = form.identifier.trim();
      if (!id) errors.identifier = "Enter your email or phone number.";
      else if (!id.includes("@") && !isPkMobile(id)) errors.identifier = "Enter a valid email or a phone like 03XX-XXXXXXX.";
      if (!form.password) errors.password = "Enter your password.";
      return errors;
    }
    if (form.name.trim().length < 2) errors.name = "Enter your name.";
    if (!isPkMobile(form.phone)) errors.phone = "Phone number should look like 03XX-XXXXXXX.";
    if (!EMAIL_RE.test(form.email.trim())) errors.email = "Enter a valid email address.";
    if (form.password.length < 8) errors.password = "Use at least 8 characters.";
    if (form.confirm !== form.password) errors.confirm = "Passwords do not match.";
    return errors;
  }

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setErrorCode("");
    const errors = validateForm();
    setFieldErrors(errors);
    if (Object.values(errors).some(Boolean)) {
      scrollToFirstError(authFormRef.current);
      return;
    }
    setSubmitting(true);
    try {
      let data;
      if (mode === "login") {
        const id = form.identifier.trim();
        data = await apiFetch("/auth/login", {
          method: "POST",
          body: JSON.stringify({
            identifier: id.includes("@") ? id.toLowerCase() : normalizePhone(id),
            password: form.password,
            emailCode: true,
          }),
        });
      } else {
        data = await apiFetch("/auth/register", {
          method: "POST",
          body: JSON.stringify({
            name: form.name.trim(),
            email: form.email.trim().toLowerCase(),
            phone: normalizePhone(form.phone),
            password: form.password,
            emailCode: true,
          }),
        });
      }
      if (data.verify) {
        // What they typed stays, so "Use a different email" does not start from an empty form.
        setCodeStep(toCodeStep("signup", data.verify));
        return;
      }
      setForm({ identifier: "", name: "", email: "", phone: "", password: "", confirm: "" });
      await afterSignIn(mode === "register");
    } catch (err) {
      const field = AUTH_ERROR_FIELDS[err.code];
      if (field) setFieldErrors({ [field]: err.message });
      else setError(err.message);
      scrollToFirstError(authFormRef.current);
      setErrorCode(err.code || "");
    } finally {
      setSubmitting(false);
    }
  }

  async function saveProfile(event) {
    event.preventDefault();
    setProfileMsg("");
    setError("");
    if (!isPkMobile(profile.phone)) {
      setError("Phone number should look like 03XX-XXXXXXX.");
      return;
    }
    setSaving(true);
    try {
      const data = await apiFetch("/auth/me", {
        method: "PATCH",
        body: JSON.stringify({ name: profile.name, phone: normalizePhone(profile.phone) }),
      });
      setCustomer(data.customer);
      setProfile({ name: data.customer.name || "", phone: data.customer.phone || "" });
      setProfileMsg("Profile saved.");
      const history = await apiFetch("/account/orders");
      setOrders(history.orders || []);
      setOrderPage(1);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function setPassword(event) {
    event.preventDefault();
    setPasswordMsg("");
    if (newPassword.length < 8) {
      setPasswordError("Use at least 8 characters.");
      return;
    }
    setSaving(true);
    try {
      const data = await apiFetch("/auth/password", {
        method: "POST",
        body: JSON.stringify({ password: newPassword }),
      });
      setCustomer(data.customer);
      setNewPassword("");
      setPasswordMsg("Password saved. You can now log in with your phone or email.");
    } catch (err) {
      setPasswordError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function logout() {
    await apiFetch("/auth/logout", { method: "POST" });
    setCustomer(null);
    setOrders([]);
    setProfileMsg("");
  }

  if (!ready) return <div className="skeleton mx-auto mt-8 h-40 max-w-5xl rounded-card px-4" />;

  if (!customer && codeStep) {
    return (
      <CodeStep
        step={codeStep}
        onStep={setCodeStep}
        onDone={async (purpose) => {
          setForm({ identifier: "", name: "", email: "", phone: "", password: "", confirm: "" });
          await afterSignIn(purpose === "signup");
        }}
        onBack={() => {
          switchMode(codeStep.purpose === "reset" ? "login" : "register");
          setCodeStep(null);
        }}
      />
    );
  }

  if (!customer && mode === "forgot") {
    return (
      <ForgotStep
        identifier={form.identifier}
        onStep={setCodeStep}
        onBack={() => switchMode("login")}
        onRegister={() => switchMode("register")}
      />
    );
  }

  if (!customer) {
    return (
      <div className="mx-auto max-w-md px-4 py-6 sm:py-8">
        <h1 className="font-display text-[28px] font-semibold sm:text-[32px]">{mode === "register" ? "Create your account" : "Account"}</h1>
        <p className="mt-1.5 text-sm text-ink-muted">
          {mode === "register"
            ? "It’s free. Keep your orders, rewards and wishlist in one place."
            : "Log in to see order history, update your details, and keep your wishlist."}
        </p>
        <form
          ref={authFormRef}
          onSubmit={onSubmit}
          noValidate
          className="mt-5 grid gap-3 rounded-2xl border border-line/70 bg-white p-4 shadow-soft sm:p-5"
        >
          <GoogleButton
            onSignedIn={() => {
              const next = new URLSearchParams(window.location.search).get("next") || "";
              if (next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")) window.location.assign(next);
              else window.location.reload();
            }}
          />
          <div className="flex gap-2">
            <Button type="button" variant={mode === "login" ? "primary" : "secondary"} onClick={() => switchMode("login")}>
              Log in
            </Button>
            <Button
              type="button"
              variant={mode === "register" ? "primary" : "secondary"}
              onClick={() => switchMode("register")}
            >
              Create account
            </Button>
          </div>

          {mode === "login" ? (
            <>
              <Field label="Email or phone" error={fieldErrors.identifier}>
                <Input
                  name="identifier"
                  value={form.identifier}
                  onChange={update}
                  autoComplete="username"
                  placeholder="you@email.com or 03XX-XXXXXXX"
                  aria-invalid={Boolean(fieldErrors.identifier)}
                />
              </Field>
              <Field label="Password" error={fieldErrors.password}>
                <Input
                  name="password"
                  type="password"
                  value={form.password}
                  onChange={update}
                  autoComplete="current-password"
                  aria-invalid={Boolean(fieldErrors.password)}
                />
              </Field>
              <button
                type="button"
                onClick={() => switchMode("forgot")}
                className="-my-1.5 min-h-11 w-fit cursor-pointer text-sm font-semibold text-brand hover:underline"
              >
                Forgot password?
              </button>
            </>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Name" error={fieldErrors.name}>
                  <Input name="name" value={form.name} onChange={update} autoComplete="name" aria-invalid={Boolean(fieldErrors.name)} />
                </Field>
                <Field label="Phone" hint="03XX-XXXXXXX" error={fieldErrors.phone}>
                  <Input
                    name="phone"
                    value={form.phone}
                    onChange={update}
                    inputMode="tel"
                    autoComplete="tel"
                    aria-invalid={Boolean(fieldErrors.phone)}
                  />
                </Field>
              </div>
              <Field label="Email" error={fieldErrors.email}>
                <Input
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={update}
                  autoComplete="email"
                  aria-invalid={Boolean(fieldErrors.email)}
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Password" hint="At least 8 characters." error={fieldErrors.password}>
                  <Input
                    name="password"
                    type="password"
                    value={form.password}
                    onChange={update}
                    autoComplete="new-password"
                    aria-invalid={Boolean(fieldErrors.password)}
                  />
                </Field>
                <Field label="Confirm password" error={fieldErrors.confirm}>
                  <Input
                    name="confirm"
                    type="password"
                    value={form.confirm}
                    onChange={update}
                    autoComplete="new-password"
                    aria-invalid={Boolean(fieldErrors.confirm)}
                  />
                </Field>
              </div>
            </>
          )}

          {error ? <p className="text-sm text-danger">{error}</p> : null}
          {errorCode === "ACCOUNT_NOT_FOUND" || errorCode === "NO_PASSWORD" ? (
            <p className="text-sm text-ink-muted">
              New to Masti Mall?{" "}
              <button type="button" className="font-semibold text-brand underline" onClick={() => switchMode("register")}>
                Create an account
              </button>
            </p>
          ) : null}
          <Button type="submit" disabled={submitting}>
            {submitting ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}
          </Button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-5 sm:py-6">
      <div className="overflow-hidden rounded-2xl border border-brand/15 bg-gradient-to-r from-[#312e81] via-[#4f46e5] to-[#7c3aed] px-4 py-3.5 text-white shadow-soft sm:px-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
          <AvatarEditor customer={customer} onChange={setCustomer} size={60} onDark />
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-sun">Your account</p>
            <h1 className="truncate font-display text-xl font-semibold leading-tight sm:text-2xl">
              Welcome {firstName(customer.name)}
            </h1>
            <p className="truncate text-xs text-white/80">{customer.email}</p>
          </div>
          </div>
          <Button
            className="h-9 shrink-0 border-white/20 bg-white/15 px-3 text-sm text-white hover:bg-white hover:text-brand"
            variant="secondary"
            onClick={logout}
          >
            <LogOut size={14} aria-hidden="true" />
            Log out
          </Button>
        </div>
      </div>

      <CreditsCard />

      <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(280px,340px)_minmax(0,1fr)] lg:items-start">
        <section className="rounded-2xl border border-line/70 bg-white p-3.5 shadow-soft sm:p-4">
          <div className="mb-3 flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-soft text-brand">
              <UserRound size={14} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold">Profile</h2>
              <p className="text-xs text-ink-muted">Name and phone for deliveries.</p>
            </div>
          </div>
          <form onSubmit={saveProfile} className="grid gap-2.5">
            <Field label="Name">
              <Input
                value={profile.name}
                onChange={(e) => setProfile((current) => ({ ...current, name: e.target.value }))}
                required
              />
            </Field>
            <Field label="Phone" hint="03XX-XXXXXXX">
              <Input
                value={profile.phone}
                onChange={(e) => setProfile((current) => ({ ...current, phone: e.target.value }))}
                inputMode="tel"
                required
              />
            </Field>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={saving} className="h-10 px-3 text-sm">
                <Save size={14} aria-hidden="true" />
                {saving ? "Saving…" : "Save profile"}
              </Button>
              {profileMsg ? <p className="text-xs font-semibold text-emerald-600">{profileMsg}</p> : null}
              {error ? <p className="text-xs text-danger">{error}</p> : null}
            </div>
          </form>

          {customer.hasPassword === false ? (
            <form onSubmit={setPassword} noValidate className="mt-4 grid gap-2.5 rounded-xl border border-dashed border-brand/30 bg-brand-soft/40 p-3">
              <div>
                <p className="font-display text-sm font-semibold text-ink">Set a password</p>
                <p className="text-xs text-ink-muted">
                  Your account was made when you placed your order. Add a password to log in on other phones too.
                </p>
              </div>
              <Field label="New password" hint="At least 8 characters." error={passwordError}>
                <Input
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setPasswordError("");
                  }}
                />
              </Field>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" disabled={saving} className="h-10 px-3 text-sm">
                  Save password
                </Button>
                {passwordMsg ? <p className="text-xs font-semibold text-emerald-600">{passwordMsg}</p> : null}
              </div>
            </form>
          ) : null}
        </section>

        <section className="rounded-2xl border border-line/70 bg-white p-3.5 shadow-soft sm:p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sun/90 text-ink">
                <History size={14} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-base font-semibold">Order history</h2>
                <p className="text-xs text-ink-muted">
                  {orders.length ? `${orders.length} order${orders.length === 1 ? "" : "s"}` : "No orders yet"}
                </p>
              </div>
            </div>
            <ButtonLink href="/track" variant="secondary" className="h-9 shrink-0 px-2.5 text-xs">
              Track
            </ButtonLink>
          </div>

          {!orders.length ? (
            <div className="rounded-xl border border-dashed border-line bg-[#faf8f4] px-3 py-5 text-center">
              <Package className="mx-auto text-brand" size={22} aria-hidden="true" />
              <p className="mt-2 font-display text-base font-semibold">No orders yet</p>
              <p className="mt-1 text-xs text-ink-muted">Logged-in orders show up here.</p>
              <ButtonLink href="/" className="mt-3 h-10 px-3 text-sm">
                Start shopping
              </ButtonLink>
            </div>
          ) : (
            <>
              <div className="grid gap-2">
                {pageOrders.map((order) => {
                  const open = openOrder === order.orderNumber;
                  return (
                    <article key={order.orderNumber} className="overflow-hidden rounded-xl border border-line/70 bg-[#faf8f4]">
                      <button
                        type="button"
                        className="flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-left transition hover:bg-white/70"
                        onClick={() => setOpenOrder(open ? "" : order.orderNumber)}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-display text-sm font-semibold text-ink">{order.orderNumber}</p>
                          <p className="text-[11px] text-ink-muted">
                            {order.createdAt
                              ? new Date(order.createdAt).toLocaleDateString("en-PK", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                })
                              : "—"}{" "}
                            · {order.items?.length || 0} item{(order.items?.length || 0) === 1 ? "" : "s"}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-sm font-semibold tabular-nums text-ink">{formatPkr(order.total)}</p>
                          <span
                            className={cn(
                              "mt-0.5 inline-flex rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide",
                              order.status === "delivered"
                                ? "bg-emerald-100 text-emerald-700"
                                : order.status === "cancelled" || order.status === "returned"
                                  ? "bg-rose-100 text-rose-700"
                                  : "bg-brand-soft text-brand"
                            )}
                          >
                            {order.status}
                          </span>
                        </div>
                      </button>
                      {open ? (
                        <div className="border-t border-line/60 bg-white px-3 py-3">
                          <OrderStatusTrack status={order.status} compact />
                          <ul className="mt-3 grid gap-1.5 text-xs sm:grid-cols-2">
                            {order.items?.map((item) => (
                              <li
                                key={`${order.orderNumber}-${item.slug}-${item.title}`}
                                className="flex justify-between gap-2"
                              >
                                <span className="min-w-0 truncate">
                                  {item.title} × {item.qty}
                                </span>
                                <span className="shrink-0 tabular-nums">{formatPkr(item.unitPrice * item.qty)}</span>
                              </li>
                            ))}
                          </ul>
                          <div className="mt-3">
                            <Link
                              href={
                                customer.phone
                                  ? `/order/${encodeURIComponent(order.orderNumber)}?phone=${encodeURIComponent(customer.phone)}`
                                  : `/order/${encodeURIComponent(order.orderNumber)}`
                              }
                              className="inline-flex h-9 cursor-pointer items-center rounded-lg bg-brand px-3 text-xs font-semibold text-white"
                            >
                              Open order
                            </Link>
                          </div>
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>

              {orderPages > 1 ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line/60 pt-3">
                  <p className="text-xs text-ink-muted">
                    Page {safeOrderPage} of {orderPages}
                    <span className="mx-1 text-line">·</span>
                    {(safeOrderPage - 1) * ORDER_PAGE_SIZE + 1}–
                    {Math.min(safeOrderPage * ORDER_PAGE_SIZE, orders.length)} of {orders.length}
                  </p>
                  <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-[#faf8f4] p-1">
                    <button
                      type="button"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                      disabled={safeOrderPage <= 1}
                      aria-label="Previous orders page"
                      onClick={() => {
                        setOpenOrder("");
                        setOrderPage((page) => Math.max(1, page - 1));
                      }}
                    >
                      <ChevronLeft size={16} aria-hidden="true" />
                    </button>
                    {(() => {
                      const windowSize = 5;
                      let start = Math.max(1, safeOrderPage - Math.floor(windowSize / 2));
                      let end = Math.min(orderPages, start + windowSize - 1);
                      start = Math.max(1, end - windowSize + 1);
                      const pages = [];
                      for (let page = start; page <= end; page += 1) pages.push(page);
                      return pages.map((page) => (
                        <button
                          key={page}
                          type="button"
                          aria-label={`Orders page ${page}`}
                          aria-current={page === safeOrderPage ? "page" : undefined}
                          className={cn(
                            "inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-semibold transition",
                            page === safeOrderPage ? "bg-brand text-white" : "text-ink hover:bg-white"
                          )}
                          onClick={() => {
                            setOpenOrder("");
                            setOrderPage(page);
                          }}
                        >
                          {page}
                        </button>
                      ));
                    })()}
                    <button
                      type="button"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                      disabled={safeOrderPage >= orderPages}
                      aria-label="Next orders page"
                      onClick={() => {
                        setOpenOrder("");
                        setOrderPage((page) => Math.min(orderPages, page + 1));
                      }}
                    >
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
