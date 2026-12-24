"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  MessageCircle,
  Package,
  Send,
  Truck,
  Wallet,
  X,
} from "@/components/icons";
import { useCheckoutSettings } from "@/hooks/useCheckoutSettings";
import { apiFetch } from "@/lib/browser";
import { cn } from "@/lib/cn";
import { SUPPORT_PHONE_DISPLAY, SUPPORT_WHATSAPP_URL } from "@/lib/contact";
import { formatPkr } from "@/lib/format";
import { HelpReviews } from "./HelpReviews";

const STORAGE_KEY = "mastimall-support-thread";
/** Fired by links elsewhere (e.g. the footer's "Need help?") to open this panel. */
export const OPEN_HELP_EVENT = "mastimall:open-help";
const POLL_MS = 3000;
const WA_PREFILL =
  "Assalam o Alaikum! I need help with an order on Masti Mall.";

/**
 * Flat customer-support emoji (yellow disc + face + headset).
 * Colors tuned to Masti Mall: sun yellow, brand indigo headset.
 */
function SupportEmojiIcon({ size = 44, className }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="32" cy="32" r="32" fill="#FBBF24" />
      <circle cx="32" cy="34" r="16.5" fill="#F8D7C2" />
      <path
        d="M17.5 30.5c1.2-9.2 7.2-14.8 14.5-14.8 7.4 0 13.4 5.6 14.5 14.8 0 0-3.8-8.6-14.5-8.6S17.5 30.5 17.5 30.5Z"
        fill="#6B4F3A"
      />
      <path
        d="M15 26.5c0-10.2 7.4-16.5 17-16.5s17 6.3 17 16.5"
        stroke="#312E81"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <rect x="10.2" y="25.5" width="7.2" height="12.2" rx="3.6" fill="#4F46E5" />
      <rect x="46.6" y="25.5" width="7.2" height="12.2" rx="3.6" fill="#4F46E5" />
      <path
        d="M50.2 37.5c2.4 2.8 2.2 7.2-1.4 9.4"
        stroke="#312E81"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="46.8" cy="48.2" r="2.4" fill="#312E81" />
      <circle cx="26.2" cy="34.2" r="2.35" fill="#1E1B4B" />
      <circle cx="37.8" cy="34.2" r="2.35" fill="#1E1B4B" />
      <circle cx="25.55" cy="33.55" r="0.7" fill="#FFFFFF" />
      <circle cx="37.15" cy="33.55" r="0.7" fill="#FFFFFF" />
    </svg>
  );
}

function WhatsAppIcon({ size = 20, className }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.435 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

function whatsappHelpUrl() {
  return `${SUPPORT_WHATSAPP_URL}?text=${encodeURIComponent(WA_PREFILL)}`;
}

function buildHelpSteps(delivery) {
  return [
    {
      id: "order",
      title: "Track an order",
      text: "Have your order number and the phone used at checkout.",
      href: "/track",
      icon: Package,
      steps: ["Open Track order", "Enter order number + phone", "See live status"],
    },
    {
      id: "shipping",
      title: "Delivery & shipping",
      text: `Free delivery from ${formatPkr(delivery.freeShippingAt)} across Pakistan.`,
      href: "/shipping",
      icon: Truck,
      steps: [
        `Under ${formatPkr(delivery.freeShippingAt)}: city fee applies`,
        `Near cities ${formatPkr(delivery.nearFee)} · others ${formatPkr(delivery.farFee)}`,
        "You’ll see courier updates on the order page",
      ],
    },
    {
      id: "pay",
      title: "Payments",
      text: "COD, JazzCash, or EasyPaisa — wallet orders need a receipt.",
      href: "/cart",
      icon: Wallet,
      steps: ["Add toys to cart", "Choose payment at checkout", "Upload receipt for JazzCash / EasyPaisa"],
    },
  ];
}

function loadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveThread(thread) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        publicId: thread.publicId,
        name: thread.name,
        phone: thread.phone,
      })
    );
  } catch {
    /* ignore */
  }
}

/** Keep the sheet above the soft keyboard on mobile. */
function useKeyboardSafeSheet(active) {
  const [offset, setOffset] = useState(0);
  const [height, setHeight] = useState(null);

  useEffect(() => {
    if (!active || typeof window === "undefined") {
      setOffset(0);
      setHeight(null);
      return undefined;
    }

    const vv = window.visualViewport;
    if (!vv) return undefined;

    function sync() {
      const layoutH = window.innerHeight;
      const visibleH = vv.height;
      const keyboard = Math.max(0, layoutH - visibleH - vv.offsetTop);
      setOffset(keyboard);
      setHeight(Math.max(280, Math.round(visibleH - 12)));
    }

    sync();
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
    window.addEventListener("resize", sync);
    return () => {
      vv.removeEventListener("resize", sync);
      vv.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, [active]);

  return { offset, height };
}

export function HelpChat() {
  const delivery = useCheckoutSettings();
  const helpSteps = useMemo(() => buildHelpSteps(delivery), [delivery]);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("help");
  // Opened from the blacklist screen: sit above that overlay so a blocked shopper can still reach us.
  const [raised, setRaised] = useState(false);
  // Phones: while the footer's last row is on screen, the floating button steps aside (that row has its own link).
  const [footerEnd, setFooterEnd] = useState(false);

  useEffect(() => {
    function openHelp(event) {
      const detail = event?.detail || {};
      setTab(["help", "chat", "whatsapp"].includes(detail.tab) ? detail.tab : "help");
      setRaised(Boolean(detail.raised));
      setOpen(true);
    }
    window.addEventListener(OPEN_HELP_EVENT, openHelp);
    return () => window.removeEventListener(OPEN_HELP_EVENT, openHelp);
  }, []);

  useEffect(() => {
    const target = document.getElementById("footer-end");
    if (!target || typeof IntersectionObserver === "undefined") return undefined;
    const phone = window.matchMedia("(max-width: 639px)");
    const observer = new IntersectionObserver(([entry]) => setFooterEnd(entry.isIntersecting && phone.matches));
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  const [guide, setGuide] = useState(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [draft, setDraft] = useState("");
  const [thread, setThread] = useState(null);
  const [messages, setMessages] = useState([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [unread, setUnread] = useState(0);
  const listRef = useRef(null);
  const composerRef = useRef(null);
  const messageCountRef = useRef(0);
  const { offset: keyboardOffset, height: sheetHeight } = useKeyboardSafeSheet(open);

  async function fetchThread(publicId, { markRead = false } = {}) {
    const qs = markRead ? "?markRead=1" : "";
    const response = await fetch(`/api/support/threads/${publicId}${qs}`, {
      cache: "no-store",
      headers: { accept: "application/json" },
      credentials: "include",
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not load chat.");
    return data;
  }

  useEffect(() => {
    const saved = loadSaved();
    if (!saved?.publicId) return;
    setName(saved.name || "");
    setPhone(saved.phone || "");
    fetchThread(saved.publicId)
      .then((data) => {
        setThread(data.thread);
        setMessages(data.messages || []);
        messageCountRef.current = data.messages?.length || 0;
        setUnread(Number(data.thread?.unreadCustomer) || 0);
      })
      .catch(() => null);
  }, []);

  useEffect(() => {
    if (!listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, open, tab, keyboardOffset]);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  useEffect(() => {
    if (!thread?.publicId) return undefined;
    let cancelled = false;

    async function poll() {
      if (document.visibilityState === "hidden") return;
      try {
        const data = await fetchThread(thread.publicId, { markRead: open && tab === "chat" });
        if (cancelled) return;
        const nextMessages = data.messages || [];
        setThread(data.thread);
        setMessages(nextMessages);
        if (!open || tab !== "chat") {
          const grew = nextMessages.length > messageCountRef.current;
          const adminUnread = Number(data.thread?.unreadCustomer) || 0;
          setUnread(adminUnread || (grew ? Math.max(1, nextMessages.length - messageCountRef.current) : 0));
        } else {
          setUnread(0);
        }
        messageCountRef.current = nextMessages.length;
      } catch {
        /* ignore */
      }
    }

    // Poll often only while chat is open; quiet background check when closed.
    poll();
    const timer = window.setInterval(poll, open ? POLL_MS : POLL_MS * 8);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [thread?.publicId, open, tab]);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  }, []);

  async function startOrSend(event) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      if (!thread?.publicId) {
        const data = await apiFetch("/support/threads", {
          method: "POST",
          body: JSON.stringify({ name: name.trim(), phone: phone.trim(), body: draft.trim() }),
        });
        setThread(data.thread);
        setMessages(data.messages || []);
        saveThread(data.thread);
        setDraft("");
        setTab("chat");
      } else {
        const data = await apiFetch(`/support/threads/${thread.publicId}/messages`, {
          method: "POST",
          body: JSON.stringify({ body: draft.trim() }),
        });
        setThread(data.thread);
        setMessages((current) => [...current, data.message]);
        setDraft("");
      }
    } catch (err) {
      setError(err.message || "Could not send. Try again.");
    } finally {
      setPending(false);
    }
  }

  function openChatTab() {
    setTab("chat");
    setGuide(null);
    setUnread(0);
  }

  function onComposerFocus() {
    window.setTimeout(() => {
      composerRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
    }, 80);
  }

  const mobileSheetStyle = sheetHeight
    ? {
        height: `${sheetHeight}px`,
        maxHeight: `${sheetHeight}px`,
        bottom: `${Math.max(0, keyboardOffset)}px`,
      }
    : undefined;

  return (
    <div
      data-keyboard-ignore
      className={cn(
        "pointer-events-none fixed z-[45] flex flex-col items-end gap-3",
        open
          ? "inset-x-0 bottom-0 sm:inset-x-auto sm:bottom-[max(1.25rem,env(safe-area-inset-bottom))] sm:right-5"
          : "help-chat-dock mobile-chrome-bottom right-3 transition-opacity duration-200 sm:right-5",
        !open && footerEnd && "invisible opacity-0"
      )}
      style={
        !open
          ? undefined
          : { ...(keyboardOffset ? { bottom: 0 } : null), ...(raised ? { zIndex: 210 } : null) }
      }
    >
      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            className={cn(
              "pointer-events-auto flex w-full flex-col overflow-hidden border-[#e8dfd0] bg-[#fbf7f1] shadow-[0_24px_60px_-28px_rgba(15,23,42,0.55)]",
              "rounded-t-[1.35rem] border border-b-0 sm:rounded-[1.35rem] sm:border",
              "h-[min(92dvh,40rem)] sm:h-[min(34rem,calc(100dvh-6rem))] sm:w-[min(24rem,calc(100vw-2.5rem))]"
            )}
            style={mobileSheetStyle}
          >
            <div className="relative shrink-0 overflow-hidden bg-[#1e1b4b] px-4 pb-3 pt-3 text-white sm:pt-4">
              <div
                className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-[#fbbf24]/25 blur-2xl"
                aria-hidden="true"
              />
              <div className="relative flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/55">Masti Mall help</p>
                  <h2 className="mt-1 font-display text-lg font-semibold leading-tight sm:text-xl">
                    {greeting}. How can I help you?
                  </h2>
                  <p className="mt-1 text-xs text-white/70">Guides, live chat, or WhatsApp — pick what feels easy.</p>
                </div>
                <button
                  type="button"
                  aria-label="Close help"
                  onClick={() => setOpen(false)}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="relative mt-3 grid grid-cols-3 gap-1 rounded-2xl bg-black/25 p-1 sm:mt-4">
                {[
                  { id: "help", label: "Guide me", Icon: BookOpen },
                  { id: "chat", label: "Live chat", Icon: MessageCircle },
                  { id: "whatsapp", label: "WhatsApp", Icon: WhatsAppIcon },
                ].map((item) => {
                  const Icon = item.Icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setTab(item.id);
                        setGuide(null);
                        if (item.id === "chat") setUnread(0);
                      }}
                      className={cn(
                        "flex min-w-0 flex-col items-center gap-1 rounded-xl px-1.5 py-2 text-center transition",
                        active
                          ? item.id === "whatsapp"
                            ? "bg-[#25D366] text-white shadow-sm"
                            : "bg-[#fbbf24] text-[#0f172a] shadow-sm"
                          : "text-white/75 hover:text-white"
                      )}
                    >
                      <Icon size={16} className={cn(active && item.id === "whatsapp" && "text-white")} />
                      <span className="w-full truncate text-[11px] font-bold leading-tight sm:text-xs">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex min-h-0 flex-1 flex-col">
              {tab === "help" ? (
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
                  {!guide ? (
                    <div className="grid gap-2">
                      <HelpReviews onNavigate={() => setOpen(false)} />
                      <p className="mt-1 px-1 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                        Pick a path
                      </p>
                      {helpSteps.map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setGuide(item)}
                            className="flex items-start gap-3 rounded-2xl border border-[#eadfce] bg-white p-3 text-left shadow-sm transition hover:border-[#f59e0b]/50 hover:shadow-md"
                          >
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#fff7ed] text-[#c2410c]">
                              <Icon size={18} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center justify-between gap-2">
                                <span className="font-display text-[15px] font-semibold text-ink">{item.title}</span>
                                <ChevronRight size={16} className="text-ink-muted" />
                              </span>
                              <span className="mt-0.5 block text-xs text-ink-muted">{item.text}</span>
                            </span>
                          </button>
                        );
                      })}
                      <div className="mt-1 grid gap-2">
                        <button
                          type="button"
                          onClick={openChatTab}
                          className="flex items-center justify-between rounded-2xl border border-dashed border-[#c4b5a0] bg-[#fffdf9] px-3 py-3 text-left transition hover:border-[#f59e0b]"
                        >
                          <span>
                            <span className="block font-display text-sm font-semibold text-ink">Want to live chat?</span>
                            <span className="text-xs text-ink-muted">Message us here — we reply in this chat.</span>
                          </span>
                          <MessageCircle size={18} className="text-[#c2410c]" />
                        </button>
                        <a
                          href={whatsappHelpUrl()}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between rounded-2xl border border-[#25D366]/35 bg-[#ecfdf5] px-3 py-3 text-left transition hover:border-[#25D366]/70 hover:bg-[#d1fae5]"
                        >
                          <span>
                            <span className="block font-display text-sm font-semibold text-[#065f46]">
                              Chat on WhatsApp
                            </span>
                            <span className="text-xs text-[#047857]">Fast replies on {SUPPORT_PHONE_DISPLAY}</span>
                          </span>
                          <span className="grid h-9 w-9 place-items-center rounded-full bg-[#25D366] text-white shadow-sm">
                            <WhatsAppIcon size={18} />
                          </span>
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="grid gap-3">
                      <button
                        type="button"
                        onClick={() => setGuide(null)}
                        className="text-left text-xs font-semibold text-ink-muted hover:text-ink"
                      >
                        ← All guides
                      </button>
                      <div className="rounded-2xl border border-[#eadfce] bg-white p-4 shadow-sm">
                        <p className="font-display text-lg font-semibold text-ink">{guide.title}</p>
                        <p className="mt-1 text-sm text-ink-muted">{guide.text}</p>
                        <ol className="mt-4 grid gap-2">
                          {guide.steps.map((step, index) => (
                            <li key={step} className="flex items-start gap-2 text-sm text-ink">
                              <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#059669]" />
                              <span>
                                <span className="font-semibold text-ink-muted">Step {index + 1}.</span> {step}
                              </span>
                            </li>
                          ))}
                        </ol>
                        <div className="mt-4 flex flex-wrap gap-2">
                          <Link
                            href={guide.href}
                            onClick={() => setOpen(false)}
                            className="inline-flex h-10 items-center rounded-full bg-ink px-4 text-sm font-semibold text-white"
                          >
                            Take me there
                          </Link>
                          <button
                            type="button"
                            onClick={openChatTab}
                            className="inline-flex h-10 items-center rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink"
                          >
                            Live chat
                          </button>
                          <a
                            href={whatsappHelpUrl()}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#25D366] px-4 text-sm font-semibold text-white"
                          >
                            <WhatsAppIcon size={15} />
                            WhatsApp
                          </a>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : tab === "whatsapp" ? (
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
                  <div className="flex h-full min-h-[16rem] flex-col items-center justify-center rounded-2xl border border-[#25D366]/25 bg-gradient-to-b from-[#ecfdf5] to-white px-4 py-8 text-center shadow-sm">
                    <span className="grid h-16 w-16 place-items-center rounded-full bg-[#25D366] text-white shadow-[0_10px_24px_-10px_rgba(37,211,102,0.9)]">
                      <WhatsAppIcon size={34} />
                    </span>
                    <h3 className="mt-4 font-display text-xl font-semibold text-ink">Chat with us on WhatsApp</h3>
                    <p className="mt-2 max-w-[18rem] text-sm text-ink-muted">
                      Message our team directly. Tap below and WhatsApp opens with a ready greeting.
                    </p>
                    <p className="mt-3 rounded-full bg-white px-3 py-1 text-sm font-semibold tabular-nums text-[#065f46] ring-1 ring-[#25D366]/30">
                      {SUPPORT_PHONE_DISPLAY}
                    </p>
                    <a
                      href={whatsappHelpUrl()}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-5 inline-flex h-12 w-full max-w-xs items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 font-display text-base font-semibold text-white shadow-[0_4px_0_0_#128C7E] transition hover:brightness-105 active:translate-y-0.5 active:shadow-none"
                    >
                      <WhatsAppIcon size={20} />
                      Open WhatsApp chat
                    </a>
                    <button
                      type="button"
                      onClick={openChatTab}
                      className="mt-3 text-sm font-semibold text-ink-muted underline-offset-2 hover:text-ink hover:underline"
                    >
                      Prefer live chat on the site instead?
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div
                    ref={listRef}
                    className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-3 py-3"
                  >
                    {!messages.length ? (
                      <div className="rounded-2xl border border-dashed border-[#d6c7b3] bg-white/70 px-3 py-5 text-center">
                        <p className="font-display text-base font-semibold text-ink">Start a live chat</p>
                        <p className="mt-1 text-xs text-ink-muted">
                          Share your name, phone, and what you need — we reply here.
                        </p>
                        <a
                          href={whatsappHelpUrl()}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-3 inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] px-3.5 py-2 text-xs font-bold text-white"
                        >
                          <WhatsAppIcon size={14} />
                          Or message on WhatsApp
                        </a>
                      </div>
                    ) : (
                      messages.map((item) => (
                        <div
                          key={item.id}
                          className={cn(
                            "max-w-[88%] rounded-2xl px-3 py-2 text-sm leading-relaxed shadow-sm",
                            item.from === "customer"
                              ? "ml-auto bg-[#1e1b4b] text-white"
                              : item.from === "admin"
                                ? "bg-white text-ink ring-1 ring-[#eadfce]"
                                : "bg-[#fff7ed] text-[#9a3412] ring-1 ring-[#fed7aa]"
                          )}
                        >
                          {item.body}
                          <p
                            className={cn(
                              "mt-1 text-[10px]",
                              item.from === "customer" ? "text-white/55" : "text-ink-muted"
                            )}
                          >
                            {item.from === "admin" ? "Masti Mall" : item.from === "system" ? "Note" : "You"} ·{" "}
                            {item.createdAt
                              ? new Date(item.createdAt).toLocaleTimeString("en-PK", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : ""}
                          </p>
                        </div>
                      ))
                    )}
                  </div>

                  <form
                    ref={composerRef}
                    onSubmit={startOrSend}
                    className="shrink-0 border-t border-[#eadfce] bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
                  >
                    {!thread ? (
                      <div className="mb-2 grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
                        <input
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          onFocus={onComposerFocus}
                          placeholder="Your name"
                          autoComplete="name"
                          enterKeyHint="next"
                          className="h-11 rounded-xl border border-line bg-[#fbf7f1] px-3 text-base outline-none ring-brand/30 focus:ring-2 sm:text-sm"
                        />
                        <input
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          onFocus={onComposerFocus}
                          placeholder="03XX…"
                          inputMode="tel"
                          autoComplete="tel"
                          enterKeyHint="next"
                          className="h-11 rounded-xl border border-line bg-[#fbf7f1] px-3 text-base outline-none ring-brand/30 focus:ring-2 sm:text-sm"
                        />
                      </div>
                    ) : null}
                    <div className="flex items-end gap-2">
                      <textarea
                        required
                        rows={2}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onFocus={onComposerFocus}
                        placeholder={thread ? "Write a reply…" : "How can we help?"}
                        enterKeyHint="send"
                        className="min-h-11 max-h-28 flex-1 resize-none rounded-xl border border-line bg-[#fbf7f1] px-3 py-2.5 text-base outline-none ring-brand/30 focus:ring-2 sm:text-sm"
                      />
                      <button
                        type="submit"
                        disabled={pending}
                        aria-label="Send message"
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#fbbf24] text-ink shadow-[0_3px_0_0_#c9860a] transition enabled:hover:brightness-105 disabled:opacity-60"
                      >
                        <Send size={16} />
                      </button>
                    </div>
                    <a
                      href={whatsappHelpUrl()}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#128C7E] hover:underline"
                    >
                      <WhatsAppIcon size={13} />
                      Prefer WhatsApp? Message {SUPPORT_PHONE_DISPLAY}
                    </a>
                    {error ? <p className="mt-2 text-xs text-rose-600">{error}</p> : null}
                  </form>
                </>
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {!open ? (
        <motion.button
          type="button"
          aria-label="Need help?"
          initial={{ opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          whileHover={{ scale: 1.04, y: -2 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => {
            setOpen(true);
            if (unread > 0 || messages.some((m) => m.from === "admin")) {
              setTab("chat");
            }
          }}
          className="pointer-events-auto relative flex items-center gap-1.5 rounded-full bg-[#1e1b4b] py-1 pl-2.5 pr-1 text-left shadow-[0_12px_28px_-12px_rgba(30,27,75,0.88)]"
        >
          <span className="font-display text-[12px] font-semibold leading-none tracking-tight text-white">
            Need help
          </span>
          <span className="relative shrink-0 drop-shadow-sm">
            <SupportEmojiIcon size={34} />
            {unread > 0 ? (
              <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-coral px-1 text-[9px] font-bold text-white ring-2 ring-white">
                {unread > 9 ? "9+" : unread}
              </span>
            ) : null}
          </span>
        </motion.button>
      ) : null}
    </div>
  );
}
