"use client";

/**
 * Admin pop-ups in place of the browser's alert() and confirm().
 *
 *   if (!(await confirmAction({ title: "Delete this product?", detail: row.title, okText: "Delete" }))) return;
 *   await showAlert({ title: "Could not delete", content: err.message, tone: "error" });
 *   notify.success("Product deleted");
 *
 * <AdminDialogs /> (mounted once by AdminShell) draws them. Several requests queue up and show one at a time.
 */

import { useEffect, useRef, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from "motion/react";
import { CircleAlert, CircleCheck, CircleX, Info, TriangleAlert, X } from "@/components/icons";
import { cn } from "@/lib/cn";

/* ---------------- store ---------------- */

let queue = [];
let toasts = [];
let nextId = 1;
const listeners = new Set();
const EMPTY = { dialog: null, toasts: [] };
let snapshot = EMPTY;

function emit() {
  snapshot = { dialog: queue[0] || null, toasts };
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function settle(id, value) {
  const item = queue.find((entry) => entry.id === id);
  if (!item) return;
  queue = queue.filter((entry) => entry.id !== id);
  emit();
  item.resolve(value);
}

function open(kind, options, fallback) {
  // Not inside the admin shell (no host on screen): fall back to the browser's own box.
  if (!listeners.size && typeof window !== "undefined") return Promise.resolve(fallback());
  return new Promise((resolve) => {
    queue = [...queue, { ...options, kind, id: nextId++, resolve }];
    emit();
  });
}

function plainText({ title, detail, content }) {
  return [title, detail, typeof content === "string" ? content : ""].filter(Boolean).join("\n\n");
}

/**
 * Ask before an action. Resolves true on OK, false on Cancel / Esc / ×.
 * tone: "danger" (default), "warning", "info", "success".
 */
export function confirmAction({
  title,
  content,
  detail,
  okText = "OK",
  cancelText = "Cancel",
  tone = "danger",
} = {}) {
  return open("confirm", { title, content, detail, okText, cancelText, tone }, () =>
    window.confirm(plainText({ title, detail, content }))
  );
}

/** A message with a single button. tone: "error" (default), "warning", "info", "success". */
export function showAlert({ title, content, detail, okText = "OK", tone = "error" } = {}) {
  return open("alert", { title, content, detail, okText, tone }, () => {
    window.alert(plainText({ title, detail, content }));
  });
}

function pushToast(tone, text, duration = 3000) {
  if (!text) return;
  const id = nextId++;
  toasts = [...toasts.slice(-3), { id, tone, text: String(text) }];
  emit();
  setTimeout(() => {
    toasts = toasts.filter((toast) => toast.id !== id);
    emit();
  }, duration);
}

/** Small message at the top of the screen that fades away by itself. */
export const notify = {
  success: (text) => pushToast("success", text),
  error: (text) => pushToast("error", text, 4500),
  info: (text) => pushToast("info", text),
};

/* ---------------- look ---------------- */

const TONES = {
  danger: { Icon: CircleAlert, icon: "text-rose-600 bg-rose-50 ring-rose-100", ok: "bg-rose-600 hover:bg-rose-500 focus-visible:ring-rose-300" },
  error: { Icon: CircleX, icon: "text-rose-600 bg-rose-50 ring-rose-100", ok: "bg-rose-600 hover:bg-rose-500 focus-visible:ring-rose-300" },
  warning: { Icon: TriangleAlert, icon: "text-amber-600 bg-amber-50 ring-amber-100", ok: "bg-amber-500 hover:bg-amber-400 focus-visible:ring-amber-300" },
  info: { Icon: Info, icon: "text-indigo-600 bg-indigo-50 ring-indigo-100", ok: "bg-indigo-600 hover:bg-indigo-500 focus-visible:ring-indigo-300" },
  success: { Icon: CircleCheck, icon: "text-emerald-600 bg-emerald-50 ring-emerald-100", ok: "bg-emerald-600 hover:bg-emerald-500 focus-visible:ring-emerald-300" },
};

const TOAST_ICONS = {
  success: { Icon: CircleCheck, className: "text-emerald-500" },
  error: { Icon: CircleX, className: "text-rose-500" },
  info: { Icon: Info, className: "text-indigo-500" },
};

function DialogBox({ dialog }) {
  const reduce = useReducedMotion();
  const bump = useAnimationControls();
  const boxRef = useRef(null);
  const okRef = useRef(null);
  const cancelRef = useRef(null);
  const tone = TONES[dialog.tone] || TONES.danger;
  const { Icon } = tone;
  const isConfirm = dialog.kind === "confirm";
  const cancel = () => settle(dialog.id, isConfirm ? false : undefined);
  const ok = () => settle(dialog.id, isConfirm ? true : undefined);

  useEffect(() => {
    const before = document.activeElement;
    // Destructive asks start on Cancel, so a stray Enter never deletes anything.
    const first = isConfirm && dialog.tone === "danger" ? cancelRef.current : okRef.current;
    first?.focus({ preventScroll: true });

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKey(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        settle(dialog.id, isConfirm ? false : undefined);
        return;
      }
      if (event.key !== "Tab" || !boxRef.current) return;
      const items = [...boxRef.current.querySelectorAll("button")];
      if (!items.length) return;
      const index = items.indexOf(document.activeElement);
      const next = event.shiftKey ? (index <= 0 ? items.length - 1 : index - 1) : (index + 1) % items.length;
      event.preventDefault();
      items[next].focus();
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      if (before && typeof before.focus === "function" && document.contains(before)) before.focus({ preventScroll: true });
    };
  }, [dialog.id, dialog.tone, isConfirm]);

  return (
    <motion.div
      className="fixed inset-0 flex items-center justify-center p-4"
      style={{ zIndex: 300 }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.18 }}
    >
      {/* Clicking outside does not close (like Ant Design's confirm): the box gives a little bump instead. */}
      <div
        className="absolute inset-0 bg-slate-950/45 backdrop-blur-[2px]"
        aria-hidden="true"
        onClick={() => {
          if (!reduce) bump.start({ scale: [1, 1.03, 1], transition: { duration: 0.26 } });
        }}
      />
      <motion.div
        initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.86, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: 6 }}
        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 460, damping: 32, mass: 0.8 }}
        className="relative w-full"
        style={{ maxWidth: "26rem" }}
      >
        <motion.div
          ref={boxRef}
          animate={bump}
          role={isConfirm ? "alertdialog" : "dialog"}
          aria-modal="true"
          aria-labelledby={`admin-dialog-${dialog.id}-title`}
          aria-describedby={dialog.content || dialog.detail ? `admin-dialog-${dialog.id}-body` : undefined}
          className="relative max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-white p-5 shadow-[0_24px_70px_-20px_rgba(15,23,42,0.45)] ring-1 ring-slate-200 sm:p-6"
        >
          <button
            type="button"
            onClick={cancel}
            aria-label="Close"
            className="absolute right-3 top-3 grid h-8 w-8 cursor-pointer place-items-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
          >
            <X size={16} aria-hidden="true" />
          </button>

          <div className="flex gap-3.5 pr-6">
            <motion.span
              initial={reduce ? false : { scale: 0.4, rotate: -20 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 520, damping: 18, delay: reduce ? 0 : 0.05 }}
              className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-full ring-4", tone.icon)}
            >
              <Icon size={20} strokeWidth={2.25} aria-hidden="true" />
            </motion.span>
            <div className="min-w-0 flex-1 pt-1.5">
              <h2 id={`admin-dialog-${dialog.id}-title`} className="text-base font-semibold leading-snug text-slate-900">
                {dialog.title}
              </h2>
              {dialog.content || dialog.detail ? (
                <div id={`admin-dialog-${dialog.id}-body`} className="mt-2 space-y-2.5 text-sm leading-relaxed text-slate-600">
                  {dialog.detail ? (
                    <p className="break-words rounded-lg bg-slate-50 px-3 py-2 font-medium text-slate-800 ring-1 ring-slate-100">
                      {dialog.detail}
                    </p>
                  ) : null}
                  {dialog.content ? <div className="whitespace-pre-line break-words">{dialog.content}</div> : null}
                </div>
              ) : null}
            </div>
          </div>

          <div className={cn("mt-6 grid gap-2 sm:flex sm:justify-end", isConfirm ? "grid-cols-2" : "grid-cols-1")}>
            {isConfirm ? (
              <button
                ref={cancelRef}
                type="button"
                onClick={cancel}
                className="inline-flex h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 sm:h-9"
              >
                {dialog.cancelText}
              </button>
            ) : null}
            <button
              ref={okRef}
              type="button"
              onClick={ok}
              className={cn(
                "inline-flex h-11 cursor-pointer items-center justify-center rounded-lg px-4 text-sm font-semibold text-white shadow-sm transition active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 sm:h-9",
                tone.ok
              )}
            >
              {dialog.okText}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

function Toasts({ items }) {
  const reduce = useReducedMotion();
  return (
    <div
      style={{ zIndex: 310 }}
      className="pointer-events-none fixed inset-x-0 top-3 flex flex-col items-center gap-2 px-4"
      role="status"
      aria-live="polite"
    >
      <AnimatePresence initial={false}>
        {items.map((toast) => {
          const { Icon, className } = TOAST_ICONS[toast.tone] || TOAST_ICONS.info;
          return (
            <motion.div
              key={toast.id}
              layout={!reduce}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: -18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 420, damping: 30 }}
              className="pointer-events-auto flex max-w-full items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-slate-800 shadow-[0_10px_30px_-12px_rgba(15,23,42,0.35)] ring-1 ring-slate-200"
            >
              <Icon size={17} className={cn("shrink-0", className)} aria-hidden="true" />
              <span className="min-w-0 break-words">{toast.text}</span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

export function AdminDialogs() {
  const state = useSyncExternalStore(subscribe, () => snapshot, () => EMPTY);
  return (
    <>
      <AnimatePresence mode="wait">
        {state.dialog ? <DialogBox key={state.dialog.id} dialog={state.dialog} /> : null}
      </AnimatePresence>
      <Toasts items={state.toasts} />
    </>
  );
}
