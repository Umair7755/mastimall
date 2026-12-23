/** Small hand-drawn SVG pictures for each game (cards, menus). Decorative only. */
export function GameArt({ slug, className }) {
  return slug === "run" ? <RunArt className={className} /> : <JetArt className={className} />;
}

function RunArt({ className }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="run-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fda4af" />
          <stop offset="1" stopColor="#fef3c7" />
        </linearGradient>
        <clipPath id="run-clip">
          <circle cx="60" cy="60" r="56" />
        </clipPath>
      </defs>
      <circle cx="60" cy="60" r="56" fill="url(#run-sky)" />
      <g clipPath="url(#run-clip)">
        <path d="M8 44 a8 8 0 0 1 14 -4 a10 10 0 0 1 18 3 a7 7 0 0 1 3 9 H8Z" fill="#fff" opacity=".75" />
        {/* toy blocks */}
        <rect x="70" y="52" width="18" height="18" rx="4" fill="#60a5fa" />
        <rect x="73" y="55" width="12" height="12" rx="2.5" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="1.6" />
        <rect x="88" y="52" width="18" height="18" rx="4" fill="#ef4444" />
        <rect x="95" y="52" width="4" height="18" fill="#fde047" />
        <rect x="88" y="59" width="18" height="4" fill="#fde047" />
        {/* coins */}
        {[
          [79, 42],
          [97, 42],
          [40, 30],
        ].map(([x, y]) => (
          <g key={x}>
            <circle cx={x} cy={y} r="5.5" fill="#f59e0b" />
            <circle cx={x} cy={y} r="4" fill="#fbbf24" />
          </g>
        ))}
        {/* ground */}
        <rect x="0" y="92" width="120" height="30" fill="#b45309" />
        <rect x="0" y="88" width="120" height="7" fill="#22c55e" />
        <rect x="0" y="93" width="120" height="2" fill="#16a34a" />
        {/* toy car */}
        <g transform="translate(96 88)">
          <rect x="-9" y="-12" width="18" height="8" rx="3.5" fill="#ef4444" />
          <rect x="-5" y="-17" width="10" height="6" rx="2.5" fill="#fecaca" />
          <circle cx="-5" cy="-3" r="3" fill="#1f2937" />
          <circle cx="5" cy="-3" r="3" fill="#1f2937" />
        </g>
        {/* hero mid-jump */}
        <g transform="translate(42 70) rotate(-6)">
          <rect x="-7" y="10" width="5" height="8" rx="2.5" fill="#312e81" />
          <rect x="2" y="8" width="5" height="8" rx="2.5" fill="#312e81" />
          <rect x="-10" y="-6" width="20" height="17" rx="6" fill="#4f46e5" />
          <rect x="-5" y="-2" width="10" height="7" rx="3" fill="#fbbf24" />
          <rect x="-11" y="-20" width="22" height="15" rx="6" fill="#6366f1" />
          <rect x="-7" y="-17" width="15" height="8" rx="4" fill="#0f172a" />
          <rect x="-3" y="-15.5" width="3" height="4.5" rx="1.5" fill="#67e8f9" />
          <rect x="3" y="-15.5" width="3" height="4.5" rx="1.5" fill="#67e8f9" />
          <path d="M0 -20 V-25" stroke="#312e81" strokeWidth="1.8" />
          <circle cx="0" cy="-27" r="2.8" fill="#fb7185" />
          <rect x="-16" y="-1" width="5" height="3" fill="#fbbf24" />
          <ellipse cx="-17" cy="-3" rx="2.5" ry="3" fill="#fbbf24" />
          <ellipse cx="-17" cy="4" rx="2.5" ry="3" fill="#fbbf24" />
        </g>
        {/* flag */}
        <rect x="16" y="54" width="2.5" height="36" fill="#e2e8f0" />
        <path d="M18.5 56 Q26 57 33 60 Q26 63 18.5 66Z" fill="#ec4899" />
      </g>
      <circle cx="60" cy="60" r="56" fill="none" stroke="#fff" strokeWidth="4" />
    </svg>
  );
}

function JetArt({ className }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="jet-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6d28d9" />
          <stop offset="1" stopColor="#f9a8d4" />
        </linearGradient>
        <clipPath id="jet-clip">
          <circle cx="60" cy="60" r="56" />
        </clipPath>
      </defs>
      <circle cx="60" cy="60" r="56" fill="url(#jet-sky)" />
      <g clipPath="url(#jet-clip)">
        {[
          [20, 20],
          [96, 30],
          [30, 70],
          [100, 78],
          [70, 14],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.4" fill="#fff" opacity=".8" />
        ))}
        <path d="M14 96 a10 10 0 0 1 18 -6 a12 12 0 0 1 22 4 a9 9 0 0 1 4 12 H14Z" fill="#fff" opacity=".55" />
        {/* drone */}
        <g transform="translate(84 34)">
          <rect x="-16" y="-8" width="32" height="2.5" fill="#334155" />
          <ellipse cx="-16" cy="-9" rx="7" ry="1.8" fill="#e2e8f0" />
          <ellipse cx="16" cy="-9" rx="7" ry="1.8" fill="#e2e8f0" />
          <circle r="10" fill="#fb7185" />
          <circle cx="-3.5" cy="1" r="2.8" fill="#fff" />
          <circle cx="3.5" cy="1" r="2.8" fill="#fff" />
          <circle cx="-3.5" cy="2" r="1.3" fill="#0f172a" />
          <circle cx="3.5" cy="2" r="1.3" fill="#0f172a" />
        </g>
        {/* bullets */}
        <rect x="56" y="34" width="4" height="10" rx="2" fill="#fbbf24" />
        <rect x="56" y="50" width="4" height="10" rx="2" fill="#fff" />
        {/* jet */}
        <g transform="translate(58 86)">
          <path d="M-4 18 L0 30 L4 18Z" fill="#f97316" />
          <path d="M0 -4 L22 10 L22 14 L0 8 L-22 14 L-22 10Z" fill="#312e81" />
          <path d="M0 8 L10 18 L-10 18Z" fill="#312e81" />
          <rect x="-7" y="-20" width="14" height="40" rx="7" fill="#4f46e5" />
          <rect x="-7" y="2" width="14" height="3" fill="#fbbf24" />
          <ellipse cx="0" cy="-9" rx="4" ry="7" fill="#bae6fd" />
          <rect x="-23" y="9" width="3" height="7" fill="#fb7185" />
          <rect x="20" y="9" width="3" height="7" fill="#fb7185" />
        </g>
        <path d="M100 98 l2 5 5 1 -4 3 1 5 -4 -3 -4 3 1 -5 -4 -3 5 -1Z" fill="#fbbf24" />
      </g>
      <circle cx="60" cy="60" r="56" fill="none" stroke="#fff" strokeWidth="4" />
    </svg>
  );
}
