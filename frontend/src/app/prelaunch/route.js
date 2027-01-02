import { META_PIXEL_ID } from "@/lib/metaPixel";
import { SOCIAL_LINKS } from "@/lib/contact";
import { teaserVideo } from "@/lib/prelaunch";
import { siteUrl } from "@/lib/seo";
import { PRELAUNCH_CSS } from "./styles";

/*
 * The pre-launch page. Plain HTML on purpose: no store code, no products, no photos, so a visit costs about
 * a tenth of a store visit. The teaser plays from YouTube and is only loaded after a tap.
 * src/middleware.js shows it in place of the home page while PRELAUNCH is on.
 */
const ICONS = "/brand/prelaunch";
const SOCIAL_ORDER = ["facebook", "instagram", "tiktok", "whatsapp", "threads", "youtube"];
const FONTS =
  "https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Playfair+Display:ital,wght@1,500&family=Poppins:wght@400;600;700;800&display=swap";
const TITLE = "Masti Mall: launching soon";
const DESCRIPTION = "Something BIG is coming. Toys for all ages and home décor, with cash on delivery all over Pakistan. Join free for launch discounts.";

const pixel = (id) => `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${id}');fbq('track','PageView');`;

const SCRIPT = `
(function () {
  function track(name) { try { window.fbq('trackCustom', name); } catch (e) {} }
  fetch('/api/analytics/visit', { method: 'POST', credentials: 'include', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ path: '/' }) }).catch(function () {});
  var join = document.getElementById('join');
  if (join) join.addEventListener('click', function () { track('PrelaunchJoinClick'); });
  // The teaser plays inside the card. YouTube is only contacted after the tap.
  var watch = document.getElementById('watch'), player = document.getElementById('player');
  if (!watch || !player) return;
  var card = player.parentNode, label = watch.textContent;
  watch.addEventListener('click', function () {
    var open = player.hidden;
    player.hidden = !open;
    card.classList.toggle('playing', open);
    watch.setAttribute('aria-expanded', String(open));
    watch.textContent = open ? '✕ Close video' : label;
    if (!open) { player.textContent = ''; return; }
    var frame = document.createElement('iframe');
    frame.src = 'https://www.youtube-nocookie.com/embed/' + watch.dataset.video + '?autoplay=1&playsinline=1&rel=0';
    frame.title = 'Masti Mall teaser video';
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    player.appendChild(frame);
    player.scrollIntoView({ block: 'center', behavior: 'smooth' });
    track('PrelaunchTeaser');
  });
})();`;

/** joined: already signed in, so the invitation to create an account is left out. */
function page({ joined, video }) {
  const site = siteUrl();
  const youtube = SOCIAL_LINKS.find((item) => item.id === "youtube")?.href;
  const social = SOCIAL_ORDER.map((id) => SOCIAL_LINKS.find((item) => item.id === id))
    .filter(Boolean)
    .map(
      (item) =>
        `<a href="${item.href}" target="_blank" rel="noopener noreferrer" aria-label="Masti Mall on ${item.label} (opens in a new tab)"><img src="${ICONS}/${item.id}.webp" alt="" width="80" height="80"></a>`
    )
    .join("");
  // No video set yet: the button opens the YouTube channel, so it never does nothing.
  const teaser = video
    ? `<button type="button" class="secondary" id="watch" aria-expanded="false" aria-controls="player" data-video="${video.id}">▶ Watch the teaser</button>`
    : `<a class="secondary" href="${youtube}" target="_blank" rel="noopener noreferrer">▶ Watch on YouTube</a>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${TITLE}</title>
<meta name="description" content="${DESCRIPTION}">
<meta name="theme-color" content="#12344f">
<link rel="canonical" href="${site}/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Masti Mall">
<meta property="og:url" content="${site}/">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${DESCRIPTION}">
<meta property="og:image" content="${site}/brand/masti-mall-share.png">
<link rel="icon" href="/brand/favicon-32.png" type="image/png">
<link rel="apple-touch-icon" href="/brand/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<style>${PRELAUNCH_CSS}</style>
${META_PIXEL_ID ? `<script>${pixel(META_PIXEL_ID)}</script>` : ""}
</head>
<body>
<main class="root">
  <div class="store" aria-hidden="true"></div>
  <div class="blurHard" aria-hidden="true"></div>
  <div class="lens" aria-hidden="true"></div>
  <div class="aurora" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
  <div class="sparkles" aria-hidden="true">${"<i></i>".repeat(10)}</div>
  <div class="card">
    <div class="badge"><span class="dot"></span> LAUNCHING SOON</div>
    <img class="logo" src="${ICONS}/logo.webp" alt="Masti Mall: Many Moods, One Mall" width="800" height="327">
    <h1 class="title">Something <span class="big">BIG</span> is coming</h1>
    <p class="promise"><em>We don’t claim to be Pakistan’s No. 1…</em><br><strong>We promise to be No. 1 in <span class="quality">quality</span>.</strong></p>
    ${joined ? "" : '<p class="offer">🎁 Create your free account now and be the first to get our <b>huge launch discounts</b>.</p>'}
    ${video ? `<div class="player${video.tall ? " tall" : ""}" id="player" hidden></div>` : ""}
    <div class="actions">${joined ? "" : '<a class="primary" id="join" href="/account?new=1&amp;next=/">Create my free account</a>'}${teaser}</div>
    <div class="perks">Toys for all ages · Home décor · Cash on Delivery all over Pakistan</div>
    <div class="social">${social}</div>
    <div class="small">Follow us so you don’t miss launch day!</div>
  </div>
</main>
<script>${SCRIPT}</script>
</body>
</html>`;
}

export async function GET(request) {
  const joined = Boolean(request.cookies.get("mall_token")?.value);
  return new Response(page({ joined, video: teaserVideo() }), {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-cache, no-store, max-age=0, must-revalidate" },
  });
}
