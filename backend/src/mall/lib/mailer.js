import { env } from '../../config/env.js';

/**
 * Sends one email. Brevo is used here only, so another service can replace it by changing this file.
 * Without BREVO_API_KEY nothing is sent and callers are told so. EMAIL_TEST=log (this computer only)
 * prints the text in the terminal instead of sending it.
 */
export class MailError extends Error {}

const testMode = () => env.mail.testLog && process.env.NODE_ENV !== 'production';

export function mailReady() {
  return Boolean(env.mail.apiKey) || testMode();
}

export async function sendMail({ to, name, subject, html, text, tag }) {
  if (testMode()) {
    console.log(`\n[email test] to ${to}\n${subject}\n${text}\n`);
    return;
  }
  if (!env.mail.apiKey) throw new MailError('Email is not set up');
  let res;
  try {
    res = await fetch(env.mail.apiUrl, {
      method: 'POST',
      headers: { 'api-key': env.mail.apiKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: env.mail.fromName, email: env.mail.from },
        replyTo: { name: env.mail.fromName, email: env.mail.from },
        to: [{ email: to, ...(name ? { name } : {}) }],
        subject,
        htmlContent: html,
        textContent: text,
        ...(tag ? { tags: [tag] } : {}),
      }),
      signal: AbortSignal.timeout(8000),
    });
  } catch (error) {
    throw new MailError(`Email service not reachable (${error.name})`);
  }
  if (!res.ok) {
    const reply = await res.json().catch(() => ({}));
    // Brevo's own code and message only: never the address, the code in the email or the key.
    throw new MailError(`Brevo ${res.status} ${reply.code || ''} ${String(reply.message || '').slice(0, 160)}`.trim());
  }
}
