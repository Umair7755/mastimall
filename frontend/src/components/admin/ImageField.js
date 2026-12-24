"use client";

import { useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "@/components/icons";
import { uploadStoreImage } from "@/lib/adminUpload";
import { cn } from "@/lib/cn";

/** One picture: preview, upload / change, remove. `onBusy` lets the form hold Save until the upload ends. */
export function ImageField({ label, hint, value, onChange, onBusy, maxSide = 1600, shape = "wide" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onPick(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    setBusy(true);
    onBusy?.(true);
    try {
      onChange(await uploadStoreImage(file, maxSide));
    } catch (err) {
      setError(err.message || "Upload failed. Try again.");
    } finally {
      setBusy(false);
      onBusy?.(false);
    }
  }

  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "grid shrink-0 place-items-center overflow-hidden border border-slate-200 bg-slate-50 text-slate-400",
            shape === "circle" ? "h-20 w-20 rounded-full" : shape === "tall" ? "h-24 w-20 rounded-xl" : "h-20 w-32 rounded-xl"
          )}
        >
          {busy ? (
            <Loader2 size={20} className="animate-spin" aria-label="Uploading" />
          ) : value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImagePlus size={20} aria-hidden="true" />
          )}
        </span>
        <div className="flex flex-wrap gap-2">
          <label
            className={cn(
              "inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-sm font-semibold text-indigo-700 focus-within:ring-2 focus-within:ring-indigo-300 hover:bg-indigo-100 lg:min-h-10",
              busy && "pointer-events-none opacity-60"
            )}
          >
            {busy ? "Uploading…" : value ? "Change" : "Upload photo"}
            <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={onPick} aria-label={`Upload: ${label}`} />
          </label>
          {value && !busy ? (
            <button
              type="button"
              onClick={() => onChange("")}
              aria-label={`Remove: ${label}`}
              className="grid h-11 w-11 place-items-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 lg:h-10 lg:w-10"
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>
      {error ? (
        <p role="alert" className="mt-1.5 text-sm text-rose-600">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}
