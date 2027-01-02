"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { apiFetch } from "@/lib/browser";
import { isPkMobile, normalizePhone } from "@/lib/phone";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SAVED = "mm_email_code";
const KEEP_MS = 30 * 60 * 1000;

/** What the server sent, plus when a new code may be asked for. */
export function toCodeStep(purpose, verify) {
  return { purpose, ticket: verify.ticket, email: verify.email, minutes: verify.minutes, resendAt: Date.now() + verify.resendIn * 1000, savedAt: Date.now() };
}

/** Phones often reload the page when the shopper comes back from their email app: keep the step for this tab. */
export function saveCodeStep(step) {
  try {
    if (step) sessionStorage.setItem(SAVED, JSON.stringify(step));
    else sessionStorage.removeItem(SAVED);
  } catch {
    /* private mode: the step just is not kept */
  }
}

export function readCodeStep() {
  try {
    const step = JSON.parse(sessionStorage.getItem(SAVED) || "null");
    return step?.ticket && Date.now() - step.savedAt < KEEP_MS ? step : null;
  } catch {
    return null;
  }
}

function BackButton({ onClick, children }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex min-h-11 w-fit cursor-pointer items-center gap-1 text-sm font-semibold text-brand hover:underline">
      <ChevronLeft size={15} aria-hidden="true" />
      {children}
    </button>
  );
}

const CARD = "mt-5 grid gap-3 rounded-2xl border border-line/70 bg-white p-4 shadow-soft sm:p-5";

/** Step 2 of sign-up and of "forgot password": type the 6 numbers from the email. */
export function CodeStep({ step, onStep, onDone, onBack }) {
  const reset = step.purpose === "reset";
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const sending = useRef(false);
  const codeRef = useRef(null);

  useEffect(() => {
    codeRef.current?.focus();
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const wait = Math.max(0, Math.ceil((step.resendAt - now) / 1000));

  async function submit(typed = code) {
    if (sending.current) return;
    const found = {};
    if (typed.length !== 6) found.code = "Enter the 6 numbers from the email.";
    if (reset && password.length < 8) found.password = "Use at least 8 characters.";
    if (reset && password !== confirm) found.confirm = "Passwords do not match.";
    setErrors(found);
    setProblem("");
    setNote("");
    if (Object.keys(found).length) return;
    sending.current = true;
    setBusy(true);
    try {
      await apiFetch(reset ? "/auth/reset" : "/auth/verify", {
        method: "POST",
        body: JSON.stringify({ ticket: step.ticket, code: typed, ...(reset ? { password } : {}) }),
      });
      saveCodeStep(null);
      await onDone(step.purpose);
    } catch (error) {
      if (String(error.code || "").startsWith("CODE_")) {
        setErrors({ code: error.message });
        setCode("");
        codeRef.current?.focus();
      } else setProblem(error.message);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  async function resend() {
    setBusy(true);
    setProblem("");
    setNote("");
    setErrors({});
    try {
      const data = await apiFetch("/auth/code/resend", {
        method: "POST",
        body: JSON.stringify({ ticket: step.ticket, purpose: step.purpose }),
      });
      onStep(toCodeStep(step.purpose, data.verify));
      setNow(Date.now());
      setCode("");
      setNote("New code sent. Older codes no longer work.");
      codeRef.current?.focus();
    } catch (error) {
      setProblem(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-6 sm:py-8">
      <h1 className="font-display text-[28px] font-semibold sm:text-[32px]">{reset ? "Choose a new password" : "Check your email"}</h1>
      <p className="mt-1.5 text-sm text-ink-muted">
        We sent a 6-digit code to <strong className="break-all text-ink">{step.email}</strong>. It works for {step.minutes} minutes.
      </p>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className={CARD}
      >
        <Field label="6-digit code" error={errors.code}>
          <Input
            ref={codeRef}
            name="code"
            value={code}
            onChange={(event) => {
              const next = event.target.value.replace(/\D/g, "").slice(0, 6);
              setCode(next);
              setErrors((current) => ({ ...current, code: "" }));
              // Sign-up has nothing else to fill in, so the sixth number sends it.
              if (!reset && next.length === 6 && next !== code) submit(next);
            }}
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-invalid={Boolean(errors.code)}
            className="text-center font-mono text-2xl font-bold tracking-[0.4em] sm:text-2xl"
          />
        </Field>
        {reset ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="New password" hint="At least 8 characters." error={errors.password}>
              <Input
                name="new-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setErrors((current) => ({ ...current, password: "" }));
                }}
                aria-invalid={Boolean(errors.password)}
              />
            </Field>
            <Field label="Confirm password" error={errors.confirm}>
              <Input
                name="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(event) => {
                  setConfirm(event.target.value);
                  setErrors((current) => ({ ...current, confirm: "" }));
                }}
                aria-invalid={Boolean(errors.confirm)}
              />
            </Field>
          </div>
        ) : null}
        {problem ? (
          <p role="alert" className="text-sm text-danger">
            {problem}
          </p>
        ) : null}
        {note ? (
          <p role="status" className="text-sm font-semibold text-emerald-700">
            {note}
          </p>
        ) : null}
        <Button type="submit" disabled={busy}>
          {busy ? "Please wait…" : reset ? "Save new password" : "Confirm and continue"}
        </Button>
        <div className="grid gap-1 text-sm text-ink-muted">
          <p>No email? Look in your spam or promotions folder.</p>
          {wait > 0 ? (
            <p className="flex min-h-11 items-center tabular-nums">You can get a new code in {wait} seconds</p>
          ) : (
            <button type="button" onClick={resend} disabled={busy} className="min-h-11 w-fit cursor-pointer font-semibold text-brand hover:underline disabled:opacity-50">
              Send a new code
            </button>
          )}
        </div>
      </form>
      <div className="mt-2">
        <BackButton onClick={onBack}>{reset ? "Back to log in" : "Use a different email"}</BackButton>
      </div>
    </div>
  );
}

/** Step 1 of "forgot password": which account is it? */
export function ForgotStep({ identifier: typed = "", onStep, onBack, onRegister }) {
  const [identifier, setIdentifier] = useState(typed);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const id = identifier.trim();
    setMissing(false);
    if (!(id.includes("@") ? EMAIL_RE.test(id) : isPkMobile(id))) {
      setError("Enter a valid email or a phone like 03XX-XXXXXXX.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const data = await apiFetch("/auth/forgot", {
        method: "POST",
        body: JSON.stringify({ identifier: id.includes("@") ? id.toLowerCase() : normalizePhone(id) }),
      });
      onStep(toCodeStep("reset", data.verify));
    } catch (err) {
      setError(err.message);
      setMissing(err.code === "ACCOUNT_NOT_FOUND");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-6 sm:py-8">
      <h1 className="font-display text-[28px] font-semibold sm:text-[32px]">Forgot your password?</h1>
      <p className="mt-1.5 text-sm text-ink-muted">Enter your email or phone number. We will email you a code to choose a new password.</p>
      <form noValidate onSubmit={submit} className={CARD}>
        <Field label="Email or phone" error={error}>
          <Input
            name="identifier"
            autoComplete="username"
            value={identifier}
            onChange={(event) => {
              setIdentifier(event.target.value);
              setError("");
            }}
            aria-invalid={Boolean(error)}
          />
        </Field>
        {missing ? (
          <button type="button" onClick={onRegister} className="min-h-11 w-fit cursor-pointer text-sm font-semibold text-brand underline">
            Create an account
          </button>
        ) : null}
        <Button type="submit" disabled={busy}>
          {busy ? "Please wait…" : "Email me a code"}
        </Button>
      </form>
      <div className="mt-2">
        <BackButton onClick={onBack}>Back to log in</BackButton>
      </div>
    </div>
  );
}
