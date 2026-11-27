import 'dotenv/config';
import { z } from 'zod';

/**
 * Validated once at boot. Fails fast with a clear message rather than
 * letting a missing env var surface later as a confusing runtime error.
 */
const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_ACCESS_EXPIRES: z.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().min(1),
  // Login attempts allowed per 15 minutes, per IP and per email. Deliberately
  // huge while developing so switching between test accounts never locks you
  // out; lower both (e.g. 5) before any real deployment.
  LOGIN_RATE_LIMIT_PER_IP: z.coerce.number().int().positive().default(500),
  LOGIN_RATE_LIMIT_PER_EMAIL: z.coerce.number().int().positive().default(500),
  // --- Email ---------------------------------------------------------------
  // "console" (default) prints emails to the terminal; "smtp" really sends.
  EMAIL_PROVIDER: z.enum(['console', 'smtp']).default('console'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  MAIL_FROM: z.string().optional(),
  // Public URL of the web app, used for links inside emails.
  APP_URL: z.string().url().default('http://localhost:5173'),
  // Public URL of this API, used for the one-click unsubscribe link in emails.
  API_URL: z.string().url().default('http://localhost:4000'),
  // DEV SAFETY: when set, EVERY outgoing email goes to this one address (the
  // intended recipient is put in the subject). Seeded users have fake
  // addresses; this stops real mail bouncing to them. Refused in production.
  MAIL_DEV_REDIRECT: z.preprocess((v) => (v === '' ? undefined : v), z.string().email().optional()),
  // Daily "people are waiting for approval" reminder to department admins.
  DIGEST_HOUR: z.coerce.number().int().min(0).max(23).default(8),
  DIGEST_TIMEZONE: z.string().default('Asia/Dhaka'),
  // Minutes before an unread chat message triggers an email (0 = off).
  MESSAGE_EMAIL_DELAY_MINUTES: z.coerce.number().int().min(0).default(10),
  BCRYPT_COST: z.coerce.number().int().min(4).max(15).default(12),
  // Dev-only convenience: when true, verification codes and password-reset
  // tokens are ALSO stored in plaintext (alongside the hash actually used
  // for verification) so they're visible in a DB browser instead of only
  // the server log. Off by default — never enable in production.
  EXPOSE_PLAINTEXT_SECRETS: z
    .string()
    .default('false')
    .transform((v) => v === 'true'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

if (env.EMAIL_PROVIDER === 'smtp' && !(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS)) {
  console.error('EMAIL_PROVIDER=smtp needs SMTP_HOST, SMTP_USER and SMTP_PASS. Refusing to start.');
  process.exit(1);
}
if (env.MAIL_DEV_REDIRECT && process.env.NODE_ENV === 'production') {
  console.error('MAIL_DEV_REDIRECT must not be set with NODE_ENV=production (it would redirect every email). Refusing to start.');
  process.exit(1);
}

if (env.EXPOSE_PLAINTEXT_SECRETS && process.env.NODE_ENV === 'production') {
  console.error('EXPOSE_PLAINTEXT_SECRETS must never be enabled with NODE_ENV=production. Refusing to start.');
  process.exit(1);
}
