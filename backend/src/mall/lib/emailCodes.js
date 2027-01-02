import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { HttpError } from '../../utils/httpError.js';
import { EmailCode } from '../models/EmailCode.js';
import { MailError, mailReady, sendMail } from './mailer.js';
import { resetCodeEmail, signupCodeEmail } from './emailTemplates.js';

const DAY = 24 * 60 * 60 * 1000;
const CODE_MINUTES = 10;
const MAX_TRIES = 5;
const RESEND_SECONDS = 60;
/** Emails to one address, so nobody can flood somebody's inbox. */
const PER_HOUR = 5;
const PER_DAY = 10;
/** Kept back from the daily limit so "forgot password" still works on a very busy sign-up day. */
const KEPT_FOR_RESETS = 30;

const sha = (value) => crypto.createHash('sha256').update(String(value)).digest('hex');
const hashCode = (id, code) => crypto.createHmac('sha256', `${env.jwtSecret}:email-code`).update(`${id}:${code}`).digest('hex');

/** The code could not go out (email service down, not set up, or today's emails are used up). */
export class CodeNotSent extends Error {}

/** ali.khan@gmail.com → al•••@gmail.com */
export function maskEmail(email) {
  const [user, domain] = String(email).split('@');
  return `${user.slice(0, user.length > 3 ? 2 : 1)}•••@${domain}`;
}

async function sentSince(since, match = {}) {
  const [row] = await EmailCode.aggregate([
    { $match: { ...match, sends: { $gte: since } } },
    { $project: { count: { $size: { $filter: { input: '$sends', cond: { $gte: ['$$this', since] } } } } } },
    { $group: { _id: null, total: { $sum: '$count' } } },
  ]);
  return row?.total || 0;
}

/** Stops with a clear message when this address was emailed a moment ago or too often. */
export async function assertCanEmail(email) {
  const now = Date.now();
  const rows = await EmailCode.find({ email, sends: { $gte: new Date(now - DAY) } }).select('sends').lean();
  const times = rows.flatMap((row) => row.sends.map((at) => at.getTime())).filter((at) => at > now - DAY);
  const wait = Math.ceil((Math.max(0, ...times) + RESEND_SECONDS * 1000 - now) / 1000);
  if (wait > 0) throw new HttpError(429, `A code was just sent. Please wait ${wait} seconds to get a new one.`, 'CODE_WAIT');
  if (times.length >= PER_DAY || times.filter((at) => at > now - DAY / 24).length >= PER_HOUR) {
    throw new HttpError(429, 'Too many codes were sent to this email. Please try again later, or WhatsApp us on 0323-4008282.', 'CODE_LIMIT');
  }
}

async function deliver(row) {
  if (!mailReady()) throw new CodeNotSent('Email is not set up');
  const cap = env.mail.dailyLimit - (row.purpose === 'signup' ? KEPT_FOR_RESETS : 0);
  if ((await sentSince(new Date(Date.now() - DAY))) >= cap) {
    console.error(`[email] the daily limit is reached: ${row.purpose} code not sent`);
    throw new CodeNotSent('Daily limit');
  }
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  const email = (row.purpose === 'reset' ? resetCodeEmail : signupCodeEmail)({ name: row.name, code, minutes: CODE_MINUTES });
  // Saved first: two quick clicks then count as two, and the code works the moment the email lands.
  const now = new Date();
  await EmailCode.updateOne(
    { _id: row._id },
    {
      $set: { codeHash: hashCode(row._id, code), tries: 0, codeExpiresAt: new Date(now.getTime() + CODE_MINUTES * 60 * 1000) },
      $push: { sends: now },
    }
  );
  try {
    await sendMail({ to: row.email, name: row.name, tag: `${row.purpose}-code`, ...email });
  } catch (error) {
    await EmailCode.updateOne({ _id: row._id }, { $pull: { sends: now }, $set: { codeHash: '' } });
    console.error(`[email] ${row.purpose} code not sent: ${error.message}`);
    if (error instanceof MailError) throw new CodeNotSent(error.message);
    throw error;
  }
}

const forBrowser = (ticket, row) => ({
  ticket,
  email: maskEmail(row.email),
  minutes: CODE_MINUTES,
  resendIn: RESEND_SECONDS,
});

/** Email a new code. Call assertCanEmail first. Returns what the page needs to ask for it. */
export async function requestCode({ purpose, email, name = '', customer, signup }) {
  const ticket = crypto.randomBytes(24).toString('base64url');
  const row = await EmailCode.create({ purpose, email, name, customer, signup, ticketHash: sha(ticket) });
  try {
    await deliver(row);
  } catch (error) {
    await EmailCode.deleteOne({ _id: row._id });
    throw error;
  }
  return forBrowser(ticket, row);
}

const EXPIRED = () => new HttpError(400, 'This code has expired. Please start again to get a new one.', 'CODE_EXPIRED');

async function openRequest(ticket, purpose) {
  const row = await EmailCode.findOne({ ticketHash: sha(ticket), purpose, usedAt: null }).lean();
  if (!row) throw EXPIRED();
  return row;
}

export async function resendCode(ticket, purpose) {
  const row = await openRequest(ticket, purpose);
  await assertCanEmail(row.email);
  await deliver(row);
  return forBrowser(ticket, row);
}

/** Checks a code and uses it up. Returns the request it belongs to, or throws. */
export async function useCode(ticket, purpose, code) {
  const open = await openRequest(ticket, purpose);
  // The try is counted before the code is compared, so many guesses at once cannot slip past the limit.
  const row = await EmailCode.findOneAndUpdate(
    { _id: open._id, usedAt: null, tries: { $lt: MAX_TRIES }, codeExpiresAt: { $gt: new Date() } },
    { $inc: { tries: 1 } },
    { new: true }
  ).lean();
  if (!row) {
    if (open.tries >= MAX_TRIES) throw new HttpError(400, 'Too many wrong tries. Tap "Send a new code".', 'CODE_TRIES');
    throw new HttpError(400, 'This code has expired. Tap "Send a new code".', 'CODE_OLD');
  }
  const expected = Buffer.from(row.codeHash, 'hex');
  const given = Buffer.from(hashCode(row._id, code), 'hex');
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) {
    const left = MAX_TRIES - row.tries;
    throw new HttpError(
      400,
      left > 0 ? `That code is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many wrong tries. Tap "Send a new code".',
      left > 0 ? 'CODE_WRONG' : 'CODE_TRIES'
    );
  }
  const used = await EmailCode.updateOne({ _id: row._id, usedAt: null }, { $set: { usedAt: new Date(), codeHash: '' }, $unset: { signup: 1 } });
  if (!used.modifiedCount) throw EXPIRED();
  return row;
}
