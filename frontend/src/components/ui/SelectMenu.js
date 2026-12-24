"use client";

import { forwardRef, useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "@/components/icons";
import { cn } from "@/lib/cn";

const LIST_MAX_HEIGHT = 288; // px, about 7 rows

/**
 * Styled dropdown that replaces a native <select> (whose open list cannot be styled).
 * Works inside <Field>: the floating label rises when a value is chosen or the menu is focused.
 * Keyboard: Enter/Space/↓ opens, ↑↓ move, Home/End, Enter picks, Esc closes, typing a letter jumps.
 * Opens upward when there is not enough room below (bottom of a phone screen).
 */
export const SelectMenu = forwardRef(function SelectMenu(
  { value, onChange, onBlur, options, placeholder = "Select", name, invalid = false, className },
  ref
) {
  const listId = useId();
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const listRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [upward, setUpward] = useState(false);

  const items = options.map((option) => (typeof option === "string" ? { value: option, label: option } : option));
  const selectedIndex = items.findIndex((item) => item.value === value);
  const selected = selectedIndex >= 0 ? items[selectedIndex] : null;

  function setButtonRef(node) {
    buttonRef.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  }

  function openMenu() {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) {
      const below = window.innerHeight - rect.bottom;
      setUpward(below < Math.min(LIST_MAX_HEIGHT, items.length * 44) + 16 && rect.top > below);
    }
    setActive(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  }

  function close(focusButton = true) {
    setOpen(false);
    if (focusButton) buttonRef.current?.focus();
  }

  function pick(index) {
    const item = items[index];
    if (!item) return;
    onChange?.(item.value);
    close();
  }

  // Close when tapping outside.
  useEffect(() => {
    if (!open) return undefined;
    function onPointerDown(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
        onBlur?.();
      }
    }
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [open, onBlur]);

  // Keep the highlighted row visible while moving with the keyboard.
  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  function onKeyDown(event) {
    if (!open) {
      if (["Enter", " ", "ArrowDown", "ArrowUp"].includes(event.key)) {
        event.preventDefault();
        openMenu();
      }
      return;
    }
    if (event.key === "Escape" || event.key === "Tab") {
      if (event.key === "Escape") event.preventDefault();
      close(event.key === "Escape");
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => Math.min(items.length - 1, index + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => Math.max(0, index - 1));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActive(items.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      pick(active);
    } else if (event.key.length === 1 && /\S/.test(event.key)) {
      const letter = event.key.toLowerCase();
      const start = active + 1;
      const order = [...items.slice(start), ...items.slice(0, start)];
      const hit = order.find((item) => item.label.toLowerCase().startsWith(letter));
      if (hit) setActive(items.indexOf(hit));
    }
  }

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        ref={setButtonRef}
        type="button"
        name={name}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-invalid={invalid || undefined}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        data-filled={selected ? "true" : undefined}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={onKeyDown}
        onBlur={(event) => {
          if (!rootRef.current?.contains(event.relatedTarget)) onBlur?.();
        }}
        className={cn(
          "flex h-11 w-full items-center justify-between gap-2 rounded-xl border-2 border-line bg-surface px-3.5 pt-0.5 text-left text-base outline-none transition-colors focus:border-brand sm:h-12",
          open && "border-brand",
          selected ? "text-ink" : "text-transparent"
        )}
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <ChevronDown
          size={18}
          aria-hidden="true"
          className={cn("shrink-0 text-ink-muted transition-transform duration-200", open && "rotate-180 text-brand")}
        />
      </button>

      {open ? (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          tabIndex={-1}
          style={{ maxHeight: LIST_MAX_HEIGHT }}
          className={cn(
            "absolute inset-x-0 z-50 overflow-y-auto overscroll-contain rounded-2xl border border-line/80 bg-white p-1.5 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.28)]",
            upward ? "bottom-full mb-1.5" : "top-full mt-1.5"
          )}
        >
          {items.map((item, index) => {
            const isSelected = index === selectedIndex;
            return (
              <li
                key={item.value}
                id={`${listId}-${index}`}
                data-index={index}
                role="option"
                aria-selected={isSelected}
                onPointerEnter={() => setActive(index)}
                onPointerDown={(event) => event.preventDefault()} // keep focus on the button
                onClick={(event) => {
                  // Inside <Field> this sits in a <label>: stop the label re-clicking the button (reopening).
                  event.preventDefault();
                  pick(index);
                }}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl px-3 text-[15px] transition-colors",
                  index === active && "bg-brand-soft",
                  isSelected ? "font-semibold text-brand" : "text-ink"
                )}
              >
                <span className="truncate">{item.label}</span>
                {isSelected ? <Check size={17} strokeWidth={2.6} aria-hidden="true" className="shrink-0" /> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
});
