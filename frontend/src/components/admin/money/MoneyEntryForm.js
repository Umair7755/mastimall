"use client";

import { useState } from "react";
import { X } from "@/components/icons";
import { AdminButton, AdminField, AdminInput, AdminSelect, Card } from "@/components/admin/ui";
import { adminFetch } from "@/lib/admin";
import { cn } from "@/lib/cn";
import { ACCOUNTS, KINDS, pkToday } from "@/components/admin/money/moneyBits";

/** Add or edit one cash book row: expense, capital, other income, withdrawal or transfer. */
export function MoneyEntryForm({ entry, initialKind = "expense", kinds, title, expenseTypes, onDone, onCancel }) {
  const choices = kinds ? KINDS.filter((k) => kinds.includes(k.id)) : KINDS;
  const [form, setForm] = useState(() => ({
    kind: entry?.kind || initialKind,
    date: entry?.date || pkToday(),
    amount: entry?.amount ? String(entry.amount) : "",
    account: entry?.account || (initialKind === "capital" ? "bank" : "cash"),
    toAccount: entry?.toAccount || "",
    category: entry?.category || "",
    note: entry?.note || "",
  }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const set = (key) => (event) => {
    const value = event.target.value;
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  };

  function check() {
    const next = {};
    const amount = Number(form.amount);
    if (!Number.isInteger(amount) || amount < 1) next.amount = "Enter the amount in whole rupees.";
    if (!form.date) next.date = "Pick a date.";
    if (form.kind === "expense" && !form.category) next.category = "Pick the expense type.";
    if (form.kind === "transfer" && (!form.toAccount || form.toAccount === form.account)) next.toAccount = "Pick a different account.";
    setErrors(next);
    return !Object.values(next).some(Boolean);
  }

  async function submit(event) {
    event.preventDefault();
    setProblem("");
    if (!check()) return;
    setBusy(true);
    try {
      const body = JSON.stringify({ ...form, amount: Number(form.amount), toAccount: form.kind === "transfer" ? form.toAccount : "" });
      const res = await adminFetch(entry ? `/admin/money/entries/${entry.id}` : "/admin/money/entries", { method: entry ? "PUT" : "POST", body });
      onDone?.(res?.entry || null);
    } catch (error) {
      setProblem(error.message);
    } finally {
      setBusy(false);
    }
  }

  const kind = KINDS.find((k) => k.id === form.kind);
  return (
    <Card className="p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-900">{entry ? "Edit entry" : title || "Add to cash book"}</p>
        {entry && onCancel ? (
          <button type="button" onClick={onCancel} className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Close">
            <X size={18} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <form onSubmit={submit} noValidate className="grid gap-3">
        {choices.length > 1 ? (
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Type">
          {choices.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={form.kind === item.id}
              onClick={() => setForm((current) => ({ ...current, kind: item.id }))}
              className={cn(
                "h-9 rounded-full border px-3 text-sm font-semibold transition",
                form.kind === item.id
                  ? item.sign === "out"
                    ? "border-rose-300 bg-rose-50 text-rose-700"
                    : item.sign === "in"
                      ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                      : "border-indigo-300 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        ) : null}
        {choices.length > 1 ? <p className="-mt-1 text-xs text-slate-500">{kind?.hint}</p> : null}

        <div className="grid gap-3 sm:grid-cols-3">
          <AdminField label="Amount (Rs)">
            <AdminInput inputMode="numeric" value={form.amount} onChange={set("amount")} placeholder="e.g. 1500" aria-invalid={Boolean(errors.amount)} />
            {errors.amount ? <span className="mt-1 block text-xs text-rose-600">{errors.amount}</span> : null}
          </AdminField>
          <AdminField label="Date">
            <AdminInput type="date" value={form.date} max={pkToday()} onChange={set("date")} />
            {errors.date ? <span className="mt-1 block text-xs text-rose-600">{errors.date}</span> : null}
          </AdminField>
          {form.kind === "expense" ? (
            <AdminField label="Expense type">
              <AdminSelect value={form.category} onChange={set("category")} aria-invalid={Boolean(errors.category)}>
                <option value="">Pick a type</option>
                {[...new Set([...(expenseTypes || []), ...(form.category ? [form.category] : [])])].map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </AdminSelect>
              {errors.category ? <span className="mt-1 block text-xs text-rose-600">{errors.category}</span> : null}
            </AdminField>
          ) : form.kind === "income" ? (
            <AdminField label="What for">
              <AdminInput value={form.category} onChange={set("category")} placeholder="e.g. Shop cash sale" />
            </AdminField>
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <AdminField label={form.kind === "transfer" ? "From account" : form.kind === "expense" || form.kind === "withdrawal" ? "Paid from" : "Money went into"}>
            <AdminSelect value={form.account} onChange={set("account")}>
              {ACCOUNTS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </AdminSelect>
          </AdminField>
          {form.kind === "transfer" ? (
            <AdminField label="To account">
              <AdminSelect value={form.toAccount} onChange={set("toAccount")} aria-invalid={Boolean(errors.toAccount)}>
                <option value="">Pick an account</option>
                {ACCOUNTS.filter((a) => a.id !== form.account).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </AdminSelect>
              {errors.toAccount ? <span className="mt-1 block text-xs text-rose-600">{errors.toAccount}</span> : null}
            </AdminField>
          ) : null}
          <AdminField label="Note (optional)" className={form.kind === "transfer" ? "" : "sm:col-span-2"}>
            <AdminInput value={form.note} onChange={set("note")} placeholder={form.kind === "expense" ? "e.g. Petrol for delivery bike" : form.kind === "transfer" ? "e.g. Cash deposit" : "e.g. Starting capital"} />
          </AdminField>
        </div>

        {problem ? <p className="text-sm text-rose-600">{problem}</p> : null}
        <div className="flex gap-2">
          <AdminButton type="submit" disabled={busy}>
            {busy ? "Saving…" : entry ? "Save changes" : "Add"}
          </AdminButton>
          {entry && onCancel ? (
            <AdminButton type="button" variant="secondary" onClick={onCancel}>
              Cancel
            </AdminButton>
          ) : null}
        </div>
      </form>
    </Card>
  );
}
