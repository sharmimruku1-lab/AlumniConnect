import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from '../logger/index.js';
import { recordOutbox } from './outbox.js';

export interface MailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
}

let smtp: Transporter | null = null;
function getTransport(): Transporter {
  smtp ??= nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465, // 465 = implicit TLS (Gmail); 587 would use STARTTLS
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
  return smtp;
}

/**
 * Dev safety: with MAIL_DEV_REDIRECT set, every email goes to that one
 * address and the real recipient is put in the subject. Seeded users have
 * fake addresses; this keeps real mail from bouncing to them.
 */
export function applyRedirect(msg: MailMessage): MailMessage {
  if (!env.MAIL_DEV_REDIRECT) return msg;
  return { ...msg, to: env.MAIL_DEV_REDIRECT, subject: `[to: ${msg.to}] ${msg.subject}` };
}

const RETRY_DELAYS_MS = [0, 10_000, 60_000]; // 3 attempts: now, +10 s, +60 s

async function sendWithRetry(msg: MailMessage, attempt = 0): Promise<void> {
  try {
    await getTransport().sendMail({
      from: env.MAIL_FROM ?? env.SMTP_USER,
      to: msg.to,
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
      headers: msg.headers,
    });
    logger.info({ to: msg.to, subject: msg.subject }, '[mailer] email sent');
  } catch (err) {
    const next = RETRY_DELAYS_MS[attempt + 1];
    logger.warn({ to: msg.to, subject: msg.subject, attempt: attempt + 1, err: (err as Error).message }, '[mailer] email failed');
    if (next === undefined) {
      logger.error({ to: msg.to, subject: msg.subject }, '[mailer] giving up on email after 3 attempts');
      return;
    }
    setTimeout(() => void sendWithRetry(msg, attempt + 1), next).unref();
  }
}

/**
 * Hands an email to the provider and returns immediately, so a slow or failing
 * mail server never holds up (or fails) the request that triggered it.
 * "console" delivers instantly into the outbox/terminal — that is what dev
 * defaults to and what every test uses.
 */
export function deliver(original: MailMessage): void {
  const msg = applyRedirect(original);
  if (env.EMAIL_PROVIDER === 'console') {
    recordOutbox(msg);
    logger.info({ to: msg.to, subject: msg.subject }, `[dev-mailer] ${msg.subject}\n${msg.text}`);
    return;
  }
  void sendWithRetry(msg);
}

/** For `npm run mail:test`: sends once and reports the real result instead of retrying in the background. */
export async function sendNowOrThrow(original: MailMessage): Promise<void> {
  const msg = applyRedirect(original);
  await getTransport().verify();
  await getTransport().sendMail({ from: env.MAIL_FROM ?? env.SMTP_USER, to: msg.to, subject: msg.subject, html: msg.html, text: msg.text });
}
