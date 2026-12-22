import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";

/** The website's little game pictures (frontend/src/components/games/GameArt.js), drawn with react-native-svg. */
export function GameArt({ slug, size = 96 }) {
  return slug === "tank" ? <TankArt size={size} /> : <JetArt size={size} />;
}

function TankArt({ size }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Defs>
        <LinearGradient id="tank-sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#7dd3fc" />
          <Stop offset="1" stopColor="#e0f2fe" />
        </LinearGradient>
        <ClipPath id="tank-clip">
          <Circle cx="60" cy="60" r="56" />
        </ClipPath>
      </Defs>
      <Circle cx="60" cy="60" r="56" fill="url(#tank-sky)" />
      <G clipPath="url(#tank-clip)">
        <Path d="M0 86 Q30 70 60 82 T120 78 V120 H0Z" fill="#4ade80" />
        <Rect x="0" y="96" width="120" height="30" fill="#16a34a" />
        <Path d="M28 46 q2 10 -1 18" stroke="#64748b" strokeWidth="1" fill="none" />
        <Ellipse cx="28" cy="36" rx="9" ry="11" fill="#fb7185" />
        <Ellipse cx="25" cy="32" rx="2.5" ry="4" fill="#fff" opacity={0.6} />
        <Path d="M92 34 q-2 8 1 14" stroke="#64748b" strokeWidth="1" fill="none" />
        <Ellipse cx="92" cy="26" rx="8" ry="10" fill="#fbbf24" />
        <Ellipse cx="89" cy="22" rx="2.2" ry="3.4" fill="#fff" opacity={0.6} />
        <Circle cx="74" cy="44" r="4" fill="#fbbf24" stroke="#b45309" strokeWidth="1.5" />
        <Circle cx="69" cy="51" r="2.4" fill="#fde68a" opacity={0.7} />
        <Rect x="56" y="60" width="26" height="7" rx="3.5" fill="#312e81" transform="rotate(-38 58 66)" />
        <Path d="M44 72 a14 14 0 0 1 28 0Z" fill="#312e81" />
        <Rect x="30" y="70" width="56" height="18" rx="8" fill="#4f46e5" />
        <Rect x="34" y="78" width="48" height="3" fill="#fbbf24" />
        <Rect x="26" y="86" width="64" height="16" rx="8" fill="#1e293b" />
        {[36, 48, 60, 72, 84].map((x) => (
          <Circle key={x} cx={x - 2} cy="94" r="4.5" fill="#94a3b8" />
        ))}
      </G>
      <Circle cx="60" cy="60" r="56" fill="none" stroke="#fff" strokeWidth="4" />
    </Svg>
  );
}

function JetArt({ size }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Defs>
        <LinearGradient id="jet-sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#6d28d9" />
          <Stop offset="1" stopColor="#f9a8d4" />
        </LinearGradient>
        <ClipPath id="jet-clip">
          <Circle cx="60" cy="60" r="56" />
        </ClipPath>
      </Defs>
      <Circle cx="60" cy="60" r="56" fill="url(#jet-sky)" />
      <G clipPath="url(#jet-clip)">
        {[
          [20, 20],
          [96, 30],
          [30, 70],
          [100, 78],
          [70, 14],
        ].map(([x, y]) => (
          <Circle key={`${x}-${y}`} cx={x} cy={y} r="1.4" fill="#fff" opacity={0.8} />
        ))}
        <Path d="M14 96 a10 10 0 0 1 18 -6 a12 12 0 0 1 22 4 a9 9 0 0 1 4 12 H14Z" fill="#fff" opacity={0.55} />
        <G transform="translate(84 34)">
          <Rect x="-16" y="-8" width="32" height="2.5" fill="#334155" />
          <Ellipse cx="-16" cy="-9" rx="7" ry="1.8" fill="#e2e8f0" />
          <Ellipse cx="16" cy="-9" rx="7" ry="1.8" fill="#e2e8f0" />
          <Circle r="10" fill="#fb7185" />
          <Circle cx="-3.5" cy="1" r="2.8" fill="#fff" />
          <Circle cx="3.5" cy="1" r="2.8" fill="#fff" />
          <Circle cx="-3.5" cy="2" r="1.3" fill="#0f172a" />
          <Circle cx="3.5" cy="2" r="1.3" fill="#0f172a" />
        </G>
        <Rect x="56" y="34" width="4" height="10" rx="2" fill="#fbbf24" />
        <Rect x="56" y="50" width="4" height="10" rx="2" fill="#fff" />
        <G transform="translate(58 86)">
          <Path d="M-4 18 L0 30 L4 18Z" fill="#f97316" />
          <Path d="M0 -4 L22 10 L22 14 L0 8 L-22 14 L-22 10Z" fill="#312e81" />
          <Path d="M0 8 L10 18 L-10 18Z" fill="#312e81" />
          <Rect x="-7" y="-20" width="14" height="40" rx="7" fill="#4f46e5" />
          <Rect x="-7" y="2" width="14" height="3" fill="#fbbf24" />
          <Ellipse cx="0" cy="-9" rx="4" ry="7" fill="#bae6fd" />
          <Rect x="-23" y="9" width="3" height="7" fill="#fb7185" />
          <Rect x="20" y="9" width="3" height="7" fill="#fb7185" />
        </G>
        <Path d="M100 98 l2 5 5 1 -4 3 1 5 -4 -3 -4 3 1 -5 -4 -3 5 -1Z" fill="#fbbf24" />
      </G>
      <Circle cx="60" cy="60" r="56" fill="none" stroke="#fff" strokeWidth="4" />
    </Svg>
  );
}
