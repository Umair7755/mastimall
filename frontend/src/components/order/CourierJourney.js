import { Truck } from "@/components/icons";
import { cn } from "@/lib/cn";

function when(value) {
  if (!value) return "";
  return new Date(value).toLocaleString("en-PK", { timeZone: "Asia/Karachi", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

/** Live courier steps under the order progress bar, newest first. */
export function CourierJourney({ shipping }) {
  const tracking = shipping?.tracking;
  if (!tracking) return null;
  const events = [...(tracking.events || [])].reverse();
  return (
    <section className="rounded-2xl border border-line/70 bg-white p-4 shadow-soft sm:p-5" data-courier-journey aria-label="Courier updates">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
          <Truck size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-semibold leading-tight text-ink">{tracking.label}</p>
          <p className="mt-0.5 break-all text-sm text-ink-muted">
            {shipping.courier} tracking number <span className="font-semibold text-ink">{shipping.trackingNumber}</span>
          </p>
        </div>
      </div>
      {events.length ? (
        <ol className="mt-4 grid gap-3 border-t border-line/60 pt-4">
          {events.map((event, index) => (
            <li key={`${events.length - index}-${event.text}`} className="flex items-start gap-3 text-sm">
              <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", index === 0 ? "bg-brand" : "bg-line")} aria-hidden="true" />
              <span className={cn("min-w-0 flex-1 break-words", index === 0 ? "font-semibold text-ink" : "text-ink-muted")}>{event.text}</span>
              {event.at ? <time dateTime={new Date(event.at).toISOString()} className="shrink-0 text-xs text-ink-muted">{when(event.at)}</time> : null}
            </li>
          ))}
        </ol>
      ) : null}
      {tracking.updatedAt ? <p className="mt-3 text-xs text-ink-muted">Checked with {shipping.courier} {when(tracking.updatedAt)}</p> : null}
    </section>
  );
}
