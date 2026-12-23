import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";

/** The website's little game pictures (frontend/src/components/games/GameArt.js), drawn with react-native-svg. */
export function GameArt({ slug, size = 96 }) {
  return slug === "run" ? <RunArt size={size} /> : <JetArt size={size} />;
}

function RunArt({ size }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Defs>
        <LinearGradient id="run-sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#fda4af" />
          <Stop offset="1" stopColor="#fef3c7" />
        </LinearGradient>
        <ClipPath id="run-clip">
          <Circle cx="60" cy="60" r="56" />
        </ClipPath>
      </Defs>
      <Circle cx="60" cy="60" r="56" fill="url(#run-sky)" />
      <G clipPath="url(#run-clip)">
        <Path
          d="M8 44 a8 8 0 0 1 14 -4 a10 10 0 0 1 18 3 a7 7 0 0 1 3 9 H8Z"
          fill="#fff"
          opacity={0.75}
        />
        <Rect x="70" y="52" width="18" height="18" rx="4" fill="#60a5fa" />
        <Rect
          x="73"
          y="55"
          width="12"
          height="12"
          rx="2.5"
          fill="none"
          stroke="#fff"
          strokeOpacity={0.6}
          strokeWidth="1.6"
        />
        <Rect x="88" y="52" width="18" height="18" rx="4" fill="#ef4444" />
        <Rect x="95" y="52" width="4" height="18" fill="#fde047" />
        <Rect x="88" y="59" width="18" height="4" fill="#fde047" />
        {[
          [79, 42],
          [97, 42],
          [40, 30],
        ].map(([x, y]) => (
          <G key={x}>
            <Circle cx={x} cy={y} r="5.5" fill="#f59e0b" />
            <Circle cx={x} cy={y} r="4" fill="#fbbf24" />
          </G>
        ))}
        <Rect x="0" y="92" width="120" height="30" fill="#b45309" />
        <Rect x="0" y="88" width="120" height="7" fill="#22c55e" />
        <Rect x="0" y="93" width="120" height="2" fill="#16a34a" />
        <G transform="translate(96 88)">
          <Rect x="-9" y="-12" width="18" height="8" rx="3.5" fill="#ef4444" />
          <Rect x="-5" y="-17" width="10" height="6" rx="2.5" fill="#fecaca" />
          <Circle cx="-5" cy="-3" r="3" fill="#1f2937" />
          <Circle cx="5" cy="-3" r="3" fill="#1f2937" />
        </G>
        <G transform="translate(42 70) rotate(-6)">
          <Rect x="-7" y="10" width="5" height="8" rx="2.5" fill="#312e81" />
          <Rect x="2" y="8" width="5" height="8" rx="2.5" fill="#312e81" />
          <Rect x="-10" y="-6" width="20" height="17" rx="6" fill="#4f46e5" />
          <Rect x="-5" y="-2" width="10" height="7" rx="3" fill="#fbbf24" />
          <Rect x="-11" y="-20" width="22" height="15" rx="6" fill="#6366f1" />
          <Rect x="-7" y="-17" width="15" height="8" rx="4" fill="#0f172a" />
          <Rect
            x="-3"
            y="-15.5"
            width="3"
            height="4.5"
            rx="1.5"
            fill="#67e8f9"
          />
          <Rect
            x="3"
            y="-15.5"
            width="3"
            height="4.5"
            rx="1.5"
            fill="#67e8f9"
          />
          <Path d="M0 -20 V-25" stroke="#312e81" strokeWidth="1.8" />
          <Circle cx="0" cy="-27" r="2.8" fill="#fb7185" />
          <Rect x="-16" y="-1" width="5" height="3" fill="#fbbf24" />
          <Ellipse cx="-17" cy="-3" rx="2.5" ry="3" fill="#fbbf24" />
          <Ellipse cx="-17" cy="4" rx="2.5" ry="3" fill="#fbbf24" />
        </G>
        <Rect x="16" y="54" width="2.5" height="36" fill="#e2e8f0" />
        <Path d="M18.5 56 Q26 57 33 60 Q26 63 18.5 66Z" fill="#ec4899" />
      </G>
      <Circle
        cx="60"
        cy="60"
        r="56"
        fill="none"
        stroke="#fff"
        strokeWidth="4"
      />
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
          <Circle
            key={`${x}-${y}`}
            cx={x}
            cy={y}
            r="1.4"
            fill="#fff"
            opacity={0.8}
          />
        ))}
        <Path
          d="M14 96 a10 10 0 0 1 18 -6 a12 12 0 0 1 22 4 a9 9 0 0 1 4 12 H14Z"
          fill="#fff"
          opacity={0.55}
        />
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
        <Path
          d="M100 98 l2 5 5 1 -4 3 1 5 -4 -3 -4 3 1 -5 -4 -3 5 -1Z"
          fill="#fbbf24"
        />
      </G>
      <Circle
        cx="60"
        cy="60"
        r="56"
        fill="none"
        stroke="#fff"
        strokeWidth="4"
      />
    </Svg>
  );
}
