/**
 * Bring the first invalid field into view and put the cursor in it.
 * Call right after setting error state: it waits two frames so React has drawn the errors.
 * Looks for Field wrappers marked data-invalid, then any [role=alert] message in the form.
 */
export function scrollToFirstError(container) {
  if (typeof window === "undefined") return;
  const root = container || document;
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      const target = root.querySelector('[data-invalid="true"]') || root.querySelector('[role="alert"]');
      if (!target) return;
      // Center it so the sticky header never covers the field.
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      const controls = 'input, textarea, select, [role="combobox"]';
      const control = target.matches(controls) ? target : target.querySelector(controls);
      if (control && typeof control.focus === "function") control.focus({ preventScroll: true });
    });
  });
}
