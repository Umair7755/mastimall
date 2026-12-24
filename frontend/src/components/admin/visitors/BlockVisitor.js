"use client";

import { useState } from "react";
import { Ban, ShieldCheck } from "@/components/icons";
import { adminFetch } from "@/lib/admin";
import { cn } from "@/lib/cn";
import { confirmAction } from "@/components/admin/dialogs";

/**
 * Blacklist / unblock one visitor. Blocking covers their browser, cart, account (if signed in)
 * and any phone or email they typed at checkout, so they see the blacklist popup and cannot order.
 */
export function BlockVisitor({ visitorId, blocked, isAdmin = false, name = "this visitor", onChanged, className }) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (isAdmin) return null;

  async function run(method) {
    setBusy(true);
    setError("");
    try {
      await adminFetch(`/admin/visitors/${encodeURIComponent(visitorId)}/block`, {
        method,
        ...(method === "POST" ? { body: JSON.stringify({ reason: reason.trim() }) } : {}),
      });
      setAsking(false);
      setReason("");
      onChanged?.(method === "POST");
    } catch (err) {
      setError(err.message || "Could not save. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (blocked) {
    return (
      <div className={cn("rounded-xl border border-rose-200 bg-rose-50 p-3", className)}>
        <p className="flex items-center gap-2 text-sm font-semibold text-rose-800">
          <Ban size={16} aria-hidden="true" /> Blacklisted
        </p>
        <p className="mt-0.5 text-xs text-rose-700">They see the blacklist popup and cannot order or sign in.</p>
        <button
          type="button"
          onClick={async () => {
            const ok = await confirmAction({
              title: "Unblock this visitor?",
              detail: name,
              content: "They will be able to shop again.",
              okText: "Unblock",
              tone: "warning",
            });
            if (ok) run("DELETE");
          }}
          disabled={busy}
          className="mt-2 inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-white text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
        >
          <ShieldCheck size={15} aria-hidden="true" /> {busy ? "Unblocking…" : "Unblock"}
        </button>
        {error ? <p className="mt-1.5 text-xs font-medium text-rose-700">{error}</p> : null}
      </div>
    );
  }

  if (!asking) {
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        className={cn(
          "inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-white text-sm font-semibold text-rose-600 hover:bg-rose-50",
          className
        )}
      >
        <Ban size={15} aria-hidden="true" /> Blacklist visitor
      </button>
    );
  }

  return (
    <form
      className={cn("rounded-xl border border-rose-200 bg-rose-50/70 p-3", className)}
      onSubmit={(event) => {
        event.preventDefault();
        run("POST");
      }}
    >
      <p className="text-sm font-semibold text-rose-800">Blacklist {name}?</p>
      <p className="mt-0.5 text-xs text-rose-700">
        Blocks this browser, their cart, their account if signed in, and the phone or email they gave. They will see the
        blacklist popup and cannot order.
      </p>
      <label className="mt-2 block">
        <span className="sr-only">Reason (optional)</span>
        <input
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={240}
          placeholder="Reason (optional), e.g. fake orders"
          className="h-10 w-full rounded-lg border border-rose-200 bg-white px-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
        />
      </label>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            setAsking(false);
            setError("");
          }}
          disabled={busy}
          className="h-10 cursor-pointer rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-rose-600 text-sm font-semibold text-white hover:bg-rose-500 disabled:opacity-60"
        >
          <Ban size={15} aria-hidden="true" /> {busy ? "Blocking…" : "Yes, blacklist"}
        </button>
      </div>
      {error ? <p className="mt-1.5 text-xs font-medium text-rose-700">{error}</p> : null}
    </form>
  );
}
