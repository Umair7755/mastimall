/** Styles of the pre-launch page (plain CSS: the page is sent as simple HTML, without the store's code). */
export const PRELAUNCH_CSS = `
html, body { margin: 0; min-height: 100%; background: #12344f; }
[hidden] { display: none !important; }
@property --px { syntax: '<percentage>'; inherits: false; initial-value: 22%; }
@property --py { syntax: '<percentage>'; inherits: false; initial-value: 30%; }

.root, .root * { box-sizing: border-box; }

.root {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: grid;
  place-items: safe center;
  overflow-y: auto;
  padding: 24px 16px;
  font-family: 'Poppins', system-ui, -apple-system, 'Segoe UI', sans-serif;
  color: #fff;
  -webkit-font-smoothing: antialiased;
}

/* layer 1: a picture of the store, softly blurred (seen inside the peek lens) */
.store { position: fixed; inset: 0; background: linear-gradient(rgba(10, 32, 48, 0.38), rgba(10, 32, 48, 0.38)), url(/brand/prelaunch/store-desktop.webp) top center / cover no-repeat #12344f; }

/* layer 2: the same picture, heavily blurred + brand tint, with a moving hole = the peek lens.
   The blur is in the picture itself: blurring live on every frame is too heavy for cheap phones. */
.blurHard {
  position: fixed;
  inset: 0;
  background: linear-gradient(135deg, rgba(8, 94, 82, 0.38) 0%, rgba(18, 52, 96, 0.38) 50%, rgba(52, 24, 92, 0.42) 100%), linear-gradient(rgba(10, 32, 48, 0.36), rgba(10, 32, 48, 0.36)), url(data:image/webp;base64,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) top center / cover no-repeat;
  --lens: 110px;
  -webkit-mask-image: radial-gradient(circle at var(--px) var(--py), transparent 0, transparent var(--lens), #000 calc(var(--lens) * 2.1));
  mask-image: radial-gradient(circle at var(--px) var(--py), transparent 0, transparent var(--lens), #000 calc(var(--lens) * 2.1));
  animation: peek 16s ease-in-out infinite;
}

/* ring that travels with the lens */
.lens {
  position: fixed;
  left: var(--px);
  top: var(--py);
  width: 220px;
  height: 220px;
  margin: -110px 0 0 -110px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.35);
  box-shadow: 0 0 40px rgba(255, 210, 120, 0.35), inset 0 0 30px rgba(255, 255, 255, 0.12);
  animation: peek 16s ease-in-out infinite;
  pointer-events: none;
}
.lens::after {
  content: 'sneak peek';
  position: absolute;
  left: 50%;
  bottom: -14px;
  transform: translateX(-50%);
  padding: 4px 12px;
  border-radius: 999px;
  background: #ffc93c;
  color: #1a1433;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  white-space: nowrap;
}

@keyframes peek {
  0%   { --px: 18%; --py: 28%; }
  22%  { --px: 80%; --py: 22%; }
  48%  { --px: 84%; --py: 74%; }
  74%  { --px: 16%; --py: 78%; }
  100% { --px: 18%; --py: 28%; }
}

/* drifting colour glows from the logo palette */
.aurora { position: fixed; inset: 0; pointer-events: none; overflow: hidden; }
.aurora span {
  position: absolute;
  width: 46vmax;
  height: 46vmax;
  border-radius: 50%;
  opacity: 0.4;
  animation: drift 22s ease-in-out infinite alternate;
}
.aurora span:nth-child(1) { background: radial-gradient(closest-side, #ff5c9a, transparent); left: -12vmax; top: -10vmax; }
.aurora span:nth-child(2) { background: radial-gradient(closest-side, #2ee6b8, transparent); right: -14vmax; top: 10vh; animation-delay: -6s; }
.aurora span:nth-child(3) { background: radial-gradient(closest-side, #ff9a33, transparent); left: 20vw; bottom: -22vmax; animation-delay: -11s; }
.aurora span:nth-child(4) { background: radial-gradient(closest-side, #7a6bff, transparent); right: 8vw; bottom: -16vmax; animation-delay: -3s; }
@keyframes drift {
  0%   { transform: translate(0, 0) scale(1); }
  50%  { transform: translate(6vw, 4vh) scale(1.12); }
  100% { transform: translate(-4vw, -3vh) scale(0.95); }
}

/* twinkling sparkles */
.sparkles { position: fixed; inset: 0; pointer-events: none; }
.sparkles i {
  position: absolute;
  width: 14px;
  height: 14px;
  background: #fff;
  clip-path: polygon(50% 0, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0 50%, 39% 39%);
  animation: twinkle 3.2s ease-in-out infinite;
  opacity: 0;
}
.sparkles i:nth-child(1)  { left: 8%;  top: 14%; animation-delay: 0s; }
.sparkles i:nth-child(2)  { left: 22%; top: 72%; animation-delay: 0.6s; background: #ffc93c; }
.sparkles i:nth-child(3)  { left: 36%; top: 10%; animation-delay: 1.2s; width: 10px; height: 10px; }
.sparkles i:nth-child(4)  { left: 64%; top: 88%; animation-delay: 1.8s; background: #ff5c9a; }
.sparkles i:nth-child(5)  { left: 78%; top: 12%; animation-delay: 0.3s; width: 18px; height: 18px; }
.sparkles i:nth-child(6)  { left: 92%; top: 46%; animation-delay: 2.2s; background: #2ee6b8; }
.sparkles i:nth-child(7)  { left: 5%;  top: 52%; animation-delay: 1.5s; width: 10px; height: 10px; }
.sparkles i:nth-child(8)  { left: 50%; top: 94%; animation-delay: 2.6s; background: #ffc93c; }
.sparkles i:nth-child(9)  { left: 88%; top: 80%; animation-delay: 0.9s; }
.sparkles i:nth-child(10) { left: 14%; top: 90%; animation-delay: 2.9s; background: #7a6bff; }
@keyframes twinkle {
  0%, 100% { opacity: 0; transform: scale(0.4) rotate(0deg); }
  50%      { opacity: 0.95; transform: scale(1) rotate(45deg); }
}

/* the launch card */
.card {
  position: relative;
  width: min(660px, 100%);
  padding: 34px 40px 28px;
  border-radius: 28px;
  text-align: center;
  background: linear-gradient(160deg, rgba(255, 255, 255, 0.16), rgba(255, 255, 255, 0.06));
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
  border: 1px solid rgba(255, 255, 255, 0.28);
  box-shadow: 0 30px 80px rgba(5, 10, 30, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.35);
  animation: rise 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}
@keyframes rise { from { opacity: 0; transform: translateY(30px) scale(0.97); } to { opacity: 1; transform: none; } }

.badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 16px;
  border-radius: 999px;
  background: rgba(10, 16, 40, 0.45);
  border: 1px solid rgba(255, 255, 255, 0.25);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.22em;
}
.dot { width: 8px; height: 8px; border-radius: 50%; background: #ff3b6b; box-shadow: 0 0 0 0 rgba(255, 59, 107, 0.7); animation: pulse 1.6s infinite; }
@keyframes pulse { 0% { box-shadow: 0 0 0 0 rgba(255, 59, 107, 0.7); } 70% { box-shadow: 0 0 0 10px rgba(255, 59, 107, 0); } 100% { box-shadow: 0 0 0 0 rgba(255, 59, 107, 0); } }

.logo {
  display: block;
  width: min(400px, 82%);
  height: auto;
  margin: 18px auto 6px;
  filter: drop-shadow(0 10px 22px rgba(0, 0, 0, 0.35));
  animation: float 5s ease-in-out infinite;
}
@keyframes float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }

.title {
  margin: 10px 0 0;
  font-family: 'Bebas Neue', Impact, sans-serif;
  font-weight: 400;
  font-size: clamp(40px, 5vw, 60px);
  white-space: nowrap;
  line-height: 1;
  letter-spacing: 0.02em;
}
.big {
  background: linear-gradient(90deg, #ff5c6b, #ff9a33, #ffd24c, #ff9a33, #ff5c6b);
  background-size: 200% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: shine 4s linear infinite;
}
@keyframes shine { to { background-position: 200% 0; } }

.promise { margin: 14px 0 0; font-size: 16px; line-height: 1.5; }
.promise em { font-family: 'Playfair Display', Georgia, serif; font-style: italic; opacity: 0.9; }
.quality { color: #ffd24c; font-weight: 800; }

.offer {
  margin: 18px auto 0;
  max-width: 440px;
  font-size: 15px;
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.92);
}
.offer b { color: #ffd24c; }

.actions { display: flex; justify-content: center; gap: 12px; margin-top: 22px; flex-wrap: wrap; }
.primary, .secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 52px;
  padding: 0 26px;
  border-radius: 999px;
  font: inherit;
  font-size: 16px;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}
.primary {
  position: relative;
  overflow: hidden;
  color: #1a1433;
  background: linear-gradient(90deg, #ffc93c, #ffd86a);
  border: 0;
  box-shadow: 0 10px 30px rgba(255, 201, 60, 0.45);
  animation: glow 2.4s ease-in-out infinite;
}
.primary::after {
  content: '';
  position: absolute;
  top: 0;
  left: -60%;
  width: 40%;
  height: 100%;
  background: linear-gradient(100deg, transparent, rgba(255, 255, 255, 0.75), transparent);
  animation: sweep 3s ease-in-out infinite;
}
@keyframes sweep { 0%, 55% { left: -60%; } 100% { left: 130%; } }
@keyframes glow { 0%, 100% { box-shadow: 0 10px 30px rgba(255, 201, 60, 0.35); } 50% { box-shadow: 0 10px 42px rgba(255, 201, 60, 0.7); } }
.secondary { color: #fff; background: rgba(255, 255, 255, 0.1); border: 1px solid rgba(255, 255, 255, 0.4); }
.primary:hover, .secondary:hover { transform: translateY(-2px); }
.primary:focus-visible, .secondary:focus-visible, .social a:focus-visible { outline: 3px solid #fff; outline-offset: 3px; }

.perks { margin-top: 18px; font-size: 13px; letter-spacing: 0.04em; color: rgba(255, 255, 255, 0.82); }

.social { display: flex; justify-content: center; gap: 12px; margin-top: 16px; }
.social a { display: block; width: 40px; height: 40px; border-radius: 50%; background: #fff; padding: 3px; transition: transform 0.15s ease; }
.social a:hover { transform: translateY(-3px) scale(1.06); }
.social img { width: 100%; height: 100%; border-radius: 50%; display: block; }

.small { margin-top: 14px; font-size: 12px; color: rgba(255, 255, 255, 0.7); }
.small a { color: #fff; }

/* teaser video, inside the card */
.player { margin: 18px auto 0; width: 100%; aspect-ratio: 16 / 9; border-radius: 18px; overflow: hidden; background: #000; box-shadow: 0 16px 40px rgba(0, 0, 0, 0.45); }
.player.tall { width: min(100%, 300px, calc(62vh * 9 / 16)); aspect-ratio: 9 / 16; }
.player iframe { display: block; width: 100%; height: 100%; border: 0; }
.playing .promise, .playing .offer, .playing .perks { display: none; }
.playing .logo { width: min(240px, 55%); margin-top: 12px; animation: none; }

/* mobile */
@media (max-width: 640px) {
  .store { background-image: linear-gradient(rgba(10, 32, 48, 0.38), rgba(10, 32, 48, 0.38)), url(/brand/prelaunch/store-mobile.webp); }
  .blurHard { background-image: linear-gradient(135deg, rgba(8, 94, 82, 0.38) 0%, rgba(18, 52, 96, 0.38) 50%, rgba(52, 24, 92, 0.42) 100%), linear-gradient(rgba(10, 32, 48, 0.36), rgba(10, 32, 48, 0.36)), url(data:image/webp;base64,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); }
  .root { padding: 16px 12px; align-items: center; }
  .card { padding: 26px 18px 22px; border-radius: 22px; }
  .badge { font-size: 10px; letter-spacing: 0.18em; padding: 6px 12px; }
  .logo { width: 80%; margin-top: 12px; }
  .title { font-size: clamp(30px, 9.4vw, 40px); }
  .promise { font-size: 14px; }
  .perks { font-size: 12px; }
  .offer { font-size: 14px; }
  .actions { flex-direction: column; gap: 10px; }
  .primary, .secondary { width: 100%; min-height: 50px; }
  .blurHard { --lens: 70px; }
  .lens { width: 140px; height: 140px; margin: -70px 0 0 -70px; }
  .lens::after { font-size: 9px; bottom: -11px; }
  .social a { width: 38px; height: 38px; }
}

@media (prefers-reduced-motion: reduce) {
  .blurHard, .lens, .aurora span, .sparkles i, .logo, .big, .primary, .primary::after, .dot, .card { animation: none !important; }
}
`;
