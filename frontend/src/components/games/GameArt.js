/** Small hand-drawn SVG pictures for each game (cards, menus). Decorative only. */
export function GameArt({ slug, className }) {
  return slug === "tank" ? <TankArt className={className} /> : <JetArt className={className} />;
}

function TankArt({ className }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <circle cx="60" cy="60" r="56" fill="#ecfeff" />
      <circle cx="60" cy="60" r="56" fill="url(#tank-sky)" />
      <defs>
        <linearGradient id="tank-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7dd3fc" />
          <stop offset="1" stopColor="#e0f2fe" />
        </linearGradient>
        <clipPath id="tank-clip">
          <circle cx="60" cy="60" r="56" />
        </clipPath>
      </defs>
      <g clipPath="url(#tank-clip)">
        <path d="M0 86 Q30 70 60 82 T120 78 V120 H0Z" fill="#4ade80" />
        <rect x="0" y="96" width="120" height="30" fill="#16a34a" />
        {/* balloons */}
        <g>
          <path d="M28 46 q2 10 -1 18" stroke="#64748b" strokeWidth="1" fill="none" />
          <ellipse cx="28" cy="36" rx="9" ry="11" fill="#fb7185" />
          <ellipse cx="25" cy="32" rx="2.5" ry="4" fill="#fff" opacity=".6" />
          <path d="M92 34 q-2 8 1 14" stroke="#64748b" strokeWidth="1" fill="none" />
          <ellipse cx="92" cy="26" rx="8" ry="10" fill="#fbbf24" />
          <ellipse cx="89" cy="22" rx="2.2" ry="3.4" fill="#fff" opacity=".6" />
        </g>
        {/* shell + spark */}
        <circle cx="74" cy="44" r="4" fill="#fbbf24" stroke="#b45309" strokeWidth="1.5" />
        <circle cx="69" cy="51" r="2.4" fill="#fde68a" opacity=".7" />
        {/* tank */}
        <g>
          <rect x="56" y="60" width="26" height="7" rx="3.5" fill="#312e81" transform="rotate(-38 58 66)" />
          <path d="M44 72 a14 14 0 0 1 28 0Z" fill="#312e81" />
          <rect x="30" y="70" width="56" height="18" rx="8" fill="#4f46e5" />
          <rect x="34" y="78" width="48" height="3" fill="#fbbf24" />
          <rect x="26" y="86" width="64" height="16" rx="8" fill="#1e293b" />
          {[36, 48, 60, 72, 84].map((x) => (
            <circle key={x} cx={x - 2} cy="94" r="4.5" fill="#94a3b8" />
          ))}
        </g>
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
