/**
 * The emails shoppers get. Email apps ignore most modern CSS, so these are tables with inline styles,
 * and they stay readable when pictures are blocked.
 */
const SITE = 'https://www.mastimall.pk';
/** The white plate is part of the picture: dark mode changes the email's colours but never the picture's. */
const LOGO = `${SITE}/brand/email-logo.png?v=2`;
const FONT = "'Nunito','Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

/** First name only, and nothing that looks like a link: the name is typed by whoever fills the form. */
function greeting(name) {
  const first = String(name || '').trim().split(/\s+/)[0].slice(0, 30);
  return /^[\p{L}\p{M}'’-]{2,}$/u.test(first) ? `Hi ${first},` : 'Hi,';
}

function layout({ preview, eyebrow, title, intro, hello, code, minutes, ending, accent }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${title}</title>
<style>
@media (max-width:520px){.pad{padding-left:22px!important;padding-right:22px!important}.code{font-size:34px!important;letter-spacing:7px!important;padding-left:7px!important}.title{font-size:24px!important}}
</style>
</head>
<body style="margin:0;padding:0;background:#f3f1fb;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f3f1fb">${preview}${'&#8199;&#65279;'.repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f3f1fb" style="background:#f3f1fb">
<tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td align="center" style="padding:0 0 18px">
<a href="${SITE}" style="text-decoration:none;color:#4f46e5;font:800 26px ${FONT}"><img src="${LOGO}" width="206" alt="Masti Mall" style="display:block;border:0;width:206px;height:auto;color:#4f46e5;font:800 26px ${FONT}"></a>
</td></tr>
<tr><td bgcolor="#ffffff" style="background:#ffffff;border-radius:22px;overflow:hidden;border:1px solid #e5e1f5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td class="pad" bgcolor="${accent.solid}" style="background:${accent.solid};background-image:${accent.gradient};padding:26px 36px 24px;border-radius:21px 21px 0 0">
<p style="margin:0 0 6px;font:800 12px ${FONT};letter-spacing:1.4px;text-transform:uppercase;color:#fcd34d">${eyebrow}</p>
<h1 class="title" style="margin:0;font:800 28px/1.2 ${FONT};color:#ffffff">${title}</h1>
</td></tr>
<tr><td class="pad" style="padding:26px 36px 0;font:400 16px/1.6 ${FONT};color:#3b3a4a">
<p style="margin:0 0 8px;font-weight:700;color:#17171c">${hello}</p>
<p style="margin:0">${intro}</p>
</td></tr>
<tr><td class="pad" style="padding:20px 36px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td align="center" bgcolor="${accent.soft}" style="background:${accent.soft};border:2px dashed ${accent.line};border-radius:16px;padding:20px 10px 18px">
<p class="code" style="margin:0;padding-left:10px;font:800 42px/1.1 'Courier New',Consolas,monospace;letter-spacing:10px;color:${accent.ink};white-space:nowrap">${code}</p>
<p style="margin:10px 0 0;font:600 13px ${FONT};color:#5f5d72">Works for ${minutes} minutes</p>
</td></tr>
</table>
</td></tr>
<tr><td class="pad" style="padding:22px 36px 30px;font:400 14px/1.6 ${FONT};color:#5f5d72">${ending}</td></tr>
</table>
</td></tr>
<tr><td align="center" style="padding:20px 16px 4px;font:400 13px/1.7 ${FONT};color:#6b6880">
Need help? WhatsApp <a href="https://wa.me/923234008282" style="color:#4f46e5;font-weight:700;text-decoration:none">0323-4008282</a> or reply to this email.<br>
Masti Mall, H587A, Alghani Garden Phase 2, Lahore<br>
<a href="${SITE}" style="color:#4f46e5;text-decoration:none">www.mastimall.pk</a>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

const PURPLE = {
  solid: '#4f46e5',
  gradient: 'linear-gradient(120deg,#3730a3,#4f46e5 55%,#7c3aed)',
  soft: '#f3f1ff',
  line: '#b9b0f5',
  ink: '#3730a3',
};
const INK = {
  solid: '#1e1b4b',
  gradient: 'linear-gradient(120deg,#17153b,#312e81)',
  soft: '#f1f1f8',
  line: '#a9a7c9',
  ink: '#1e1b4b',
};

export function signupCodeEmail({ name, code, minutes }) {
  const hello = greeting(name);
  return {
    subject: `${code} is your Masti Mall sign-up code`,
    html: layout({
      accent: PURPLE,
      preview: `Enter this code to finish making your account. It works for ${minutes} minutes.`,
      eyebrow: 'Welcome to Masti Mall',
      title: 'Confirm your email',
      hello: escapeHtml(hello),
      intro: 'You are one step away. Enter this code on the sign-up page to finish making your account.',
      code,
      minutes,
      ending: 'Did not sign up? You can ignore this email. The account stays closed without the code.',
    }),
    text: `${hello}\n\nYour Masti Mall sign-up code is ${code}\nIt works for ${minutes} minutes.\n\nDid not sign up? You can ignore this email. The account stays closed without the code.\n\nNeed help? WhatsApp 0323-4008282\n${SITE}`,
  };
}

export function resetCodeEmail({ name, code, minutes }) {
  const hello = greeting(name);
  return {
    subject: `${code} is your Masti Mall password reset code`,
    html: layout({
      accent: INK,
      preview: `Enter this code to choose a new password. It works for ${minutes} minutes.`,
      eyebrow: 'Account security',
      title: 'Reset your password',
      hello: escapeHtml(hello),
      intro: 'We got a request to change the password of your Masti Mall account. Enter this code, then choose a new password.',
      code,
      minutes,
      ending: 'Did not ask for this? You can ignore this email. Your password stays the same.',
    }),
    text: `${hello}\n\nYour Masti Mall password reset code is ${code}\nIt works for ${minutes} minutes.\n\nDid not ask for this? You can ignore this email. Your password stays the same.\n\nNeed help? WhatsApp 0323-4008282\n${SITE}`,
  };
}
