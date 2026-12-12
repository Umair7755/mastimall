"use client";

import { useEffect } from "react";

const TEXT_INPUT = /^(text|email|tel|password|search|number|url|date|time|datetime-local|month|week)$/;

function isTypingField(el) {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.isContentEditable || el.tagName === "TEXTAREA") return true;
  if (el.tagName === "INPUT") return TEXT_INPUT.test(el.type || "text");
  return false;
}

/**
 * Phones: while the user types in a page form (account, checkout, reviews…), mark
 * <html data-keyboard="open"> so CSS can give the form the whole screen:
 * the sticky header scrolls away and floating buttons (help, purchase toast) hide.
 * Fields inside the header (search) and the help chat are left alone.
 */
export function KeyboardWatcher() {
  useEffect(() => {
    const root = document.documentElement;
    let closeTimer;

    function onFocusIn(event) {
      const el = event.target;
      if (window.innerWidth >= 1024 || !isTypingField(el)) return;
      if (el.closest("header, [data-keyboard-ignore]")) return;
      window.clearTimeout(closeTimer);
      root.dataset.keyboard = "open";
      // After the keyboard finishes opening, keep the field in the middle of what is left.
      window.setTimeout(() => {
        if (document.activeElement === el) el.scrollIntoView({ block: "center", behavior: "smooth" });
      }, 350);
    }

    function onFocusOut() {
      // Moving from one field to the next fires focusout then focusin: wait before closing.
      closeTimer = window.setTimeout(() => {
        if (!isTypingField(document.activeElement)) delete root.dataset.keyboard;
      }, 150);
    }

    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      window.clearTimeout(closeTimer);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      delete root.dataset.keyboard;
    };
  }, []);

  return null;
}
