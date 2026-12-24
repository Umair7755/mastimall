"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Ban, ChevronRight, Mail, MessageCircle } from "@/components/icons";
import { apiFetch, isBlacklistedError } from "@/lib/browser";
import { SUPPORT_EMAIL, SUPPORT_PHONE_DISPLAY, SUPPORT_WHATSAPP_URL } from "@/lib/contact";
import { OPEN_HELP_EVENT } from "@/components/support/HelpChat";

const EVENT = "mastimall:blacklisted";

const APPEAL_TEXT =
  "Hi Masti Mall, my access to the store is blocked. I think this may be a mistake. Can you please check?";
const WHATSAPP_HREF = `${SUPPORT_WHATSAPP_URL}?text=${encodeURIComponent(APPEAL_TEXT)}`;
const MAIL_HREF = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
  "My Masti Mall access is blocked"
)}&body=${encodeURIComponent(APPEAL_TEXT)}`;

export function signalBlacklisted(reason) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { reason: reason || "" } }));
}

/** Opens the site's live chat above this screen (support stays reachable while blocked). */
function openSupportChat() {
  window.dispatchEvent(new CustomEvent(OPEN_HELP_EVENT, { detail: { tab: "chat", raised: true } }));
}

function WhatsAppGlyph({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.435 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

const optionClass =
  "group flex w-full items-center gap-3 rounded-xl bg-white p-3 text-left ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2";

function OptionBody({ icon, iconClass, title, subtitle }) {
  return (
    <>
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${iconClass}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-slate-900">{title}</span>
        <span className="block truncate text-xs text-slate-500">{subtitle}</span>
      </span>
      <ChevronRight
        size={16}
        className="shrink-0 text-slate-400 transition group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    </>
  );
}

/**
 * Storefront lockout when the shopper is on the blocklist.
 * Covers initial check + any later API 403 BLACKLISTED responses.
 */
export function AccessGate() {
  const pathname = usePathname();
  const [blocked, setBlocked] = useState(false);
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return undefined;

    let cancelled = false;
    apiFetch("/access/status")
      .then((data) => {
        if (cancelled) return;
        if (data?.blocked) {
          setBlocked(true);
          setReason(data.reason || "");
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (isBlacklistedError(err)) {
          setBlocked(true);
          setReason(err.message || "");
        }
      });

    function onBlocked(event) {
      setBlocked(true);
      setReason(event?.detail?.reason || "");
    }
    window.addEventListener(EVENT, onBlocked);
    return () => {
      cancelled = true;
      window.removeEventListener(EVENT, onBlocked);
    };
  }, [pathname]);

  useEffect(() => {
    if (!blocked || pathname?.startsWith("/admin")) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [blocked, pathname]);

  if (!blocked || pathname?.startsWith("/admin")) return null;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/80 px-4 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="blacklist-title"
      aria-describedby="blacklist-body"
    >
      <div className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-slate-200">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
          <Ban size={22} strokeWidth={2.25} aria-hidden="true" />
        </div>
        <h2 id="blacklist-title" className="mt-4 text-center text-xl font-semibold text-slate-900">
          You are blacklisted
        </h2>
        <p id="blacklist-body" className="mt-2 text-center text-sm leading-relaxed text-slate-600">
          {reason ||
            "You cannot browse, add to cart, or place orders on Masti Mall. If you think this is a mistake, contact support."}
        </p>
        <p className="mt-3 text-center text-xs text-slate-400">This store is unavailable for your account or device.</p>

        <section aria-labelledby="blacklist-support" className="mt-5 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100">
          <h3
            id="blacklist-support"
            className="px-1 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500"
          >
            Contact support
          </h3>
          <p className="mt-1 px-1 text-sm text-slate-600">Think this is a mistake? Reach us and our team will review it.</p>
          <ul className="mt-3 space-y-2">
            <li>
              <button
                type="button"
                onClick={openSupportChat}
                className={`${optionClass} hover:ring-indigo-300 focus-visible:ring-indigo-500`}
              >
                <OptionBody
                  icon={<MessageCircle size={18} strokeWidth={2.25} aria-hidden="true" />}
                  iconClass="bg-indigo-50 text-indigo-600"
                  title="Message us here"
                  subtitle="Live chat with our team on this site"
                />
              </button>
            </li>
            <li>
              <a
                href={WHATSAPP_HREF}
                target="_blank"
                rel="noopener noreferrer"
                className={`${optionClass} hover:ring-emerald-300 focus-visible:ring-emerald-500`}
              >
                <OptionBody
                  icon={<WhatsAppGlyph />}
                  iconClass="bg-emerald-50 text-[#16a34a]"
                  title="WhatsApp"
                  subtitle={SUPPORT_PHONE_DISPLAY}
                />
              </a>
            </li>
            <li>
              <a href={MAIL_HREF} className={`${optionClass} hover:ring-amber-300 focus-visible:ring-amber-500`}>
                <OptionBody
                  icon={<Mail size={18} strokeWidth={2.25} aria-hidden="true" />}
                  iconClass="bg-amber-50 text-amber-600"
                  title="Email"
                  subtitle={SUPPORT_EMAIL}
                />
              </a>
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
