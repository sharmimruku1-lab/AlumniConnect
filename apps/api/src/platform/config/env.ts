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

if (env.EXPOSE_PLAINTEXT_SECRETS && process.env.NODE_ENV === 'production') {
  console.error('EXPOSE_PLAINTEXT_SECRETS must never be enabled with NODE_ENV=production. Refusing to start.');
  process.exit(1);
}
