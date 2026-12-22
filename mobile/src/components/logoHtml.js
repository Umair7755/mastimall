import { SITE_URL } from "../lib/api";

/** The website's living logo (blinking eyes, bouncing letters), drawn by its own script. */
export const LOGO_RATIO = 686 / 230;

export function logoHtml(dark) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>html,body{margin:0;padding:0;height:100%;background:transparent;overflow:hidden;-webkit-tap-highlight-color:transparent}#l{width:100%;height:100%}</style></head>
<body><div id="l" data-masti-logo data-slogan="moods" data-orbit="false" data-tagline="false"${dark ? ' data-theme="dark"' : ""}></div>
<script src="${SITE_URL}/brand/masti-mall-logo.js"></script></body></html>`;
}
