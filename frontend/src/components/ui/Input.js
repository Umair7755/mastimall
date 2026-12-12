import { cn } from "@/lib/cn";

/**
 * Outlined field with a floating label (Material style).
 * The label sits inside the box like a placeholder; on focus, or once there is a value,
 * it shrinks onto the top border. Styles live in globals.css (.mm-field).
 * `compact` is kept for older callers: every field is now the compact size.
 */
export function Field({ label, hint, error, children, className }) {
  return (
    <div className={cn("mm-field", className)} data-invalid={error ? "true" : undefined}>
      <label className="mm-field-box">
        {children}
        <span className="mm-field-label">{label}</span>
      </label>
      {error ? (
        <span className="mm-field-msg mm-field-error" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="mm-field-msg">{hint}</span>
      ) : null}
    </div>
  );
}

// A single space keeps :placeholder-shown working, which is what floats the label.
export function Input({ className, placeholder = " ", ...props }) {
  return (
    <input
      placeholder={placeholder}
      className={cn(
        "h-11 w-full rounded-xl border-2 border-line bg-surface px-3.5 pt-0.5 text-base text-ink outline-none transition-colors focus:border-brand sm:h-12",
        className
      )}
      {...props}
    />
  );
}

export function TextArea({ className, placeholder = " ", ...props }) {
  return (
    <textarea
      placeholder={placeholder}
      className={cn(
        "min-h-24 w-full rounded-xl border-2 border-line bg-surface px-3.5 py-3 text-base text-ink outline-none transition-colors focus:border-brand",
        className
      )}
      {...props}
    />
  );
}
