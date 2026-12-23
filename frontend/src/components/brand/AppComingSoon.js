import { cn } from "@/lib/cn";

/** Android robot head, drawn simply so it reads at small sizes. */
function AndroidIcon({ className }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      <path
        d="M7.2 7.6 5 3.8M16.8 7.6 19 3.8"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="M2.2 18a9.8 9.8 0 0 1 19.6 0Z" />
      <circle cx="7.9" cy="13.6" r="1.25" fill="#111" />
      <circle cx="16.1" cy="13.6" r="1.25" fill="#111" />
    </svg>
  );
}

function AppleIcon({ className }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
    </svg>
  );
}

const STORES = [
  {
    id: "android",
    label: "Android",
    icon: AndroidIcon,
    tint: "text-[#3ddc84]",
  },
  { id: "ios", label: "iPhone (iOS)", icon: AppleIcon, tint: "text-white" },
];

/** "Our app is coming soon" card with Android and iOS badges. Badges are not links yet. */
export function AppComingSoon({ className }) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-2xl border border-white/12 bg-white/8 p-4 backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-5 lg:flex-col lg:items-stretch lg:gap-3 lg:px-4",
        className,
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-display text-lg leading-tight text-white">
            Masti Mall app
          </p>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sun px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-ink">
            <span
              className="h-1.5 w-1.5 animate-pulse rounded-full bg-coral"
              aria-hidden="true"
            />
            Coming soon
          </span>
        </div>
        <p className="mt-1 text-sm leading-snug text-white/70">
          Shop, track orders and play games from your phone.
        </p>
      </div>
      <ul className="grid shrink-0 grid-cols-2 gap-2 sm:w-[22rem] lg:w-full">
        {STORES.map(({ id, label, icon: Icon, tint }) => (
          <li
            key={id}
            aria-label={`${label} app coming soon`}
            className="flex min-h-12 items-center gap-2.5 rounded-xl border border-white/15 bg-black/35 px-3 py-2"
          >
            <Icon className={cn("h-6 w-6 shrink-0", tint)} />
            <span className="min-w-0 leading-tight">
              <span className="block text-[10px] uppercase tracking-wide text-white/60">
                Soon on
              </span>
              <span className="block truncate font-display text-sm text-white">
                {label}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
