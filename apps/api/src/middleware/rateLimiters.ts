import rateLimit from 'express-rate-limit';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../platform/config/env.js';
import { redis } from '../platform/redis/client.js';
import { TooManyRequestsError } from '../platform/errors/AppError.js';

/**
 * Per-IP limiter on login (LOGIN_RATE_LIMIT_PER_IP, default 500) / 15 min. In-memory store — this pass
 * runs a single API process, so a Redis-backed store (architecture §13's
 * production-scale recommendation) would be pure overhead. Swap the store
 * if/when the API scales to multiple processes.
 */
export const loginIpRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.LOGIN_RATE_LIMIT_PER_IP,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'TOO_MANY_REQUESTS', message: 'Too many login attempts, please try again later' } },
});

/**
 * Per-email limiter on login (LOGIN_RATE_LIMIT_PER_EMAIL, default 500) / 15 min, independent of IP.
 * express-rate-limit can't key by request body, so this is a small direct
 * Redis counter instead. Closes the gap where an attacker spreads attempts
 * against one victim email across many IPs.
 */
const PER_EMAIL_LIMIT = env.LOGIN_RATE_LIMIT_PER_EMAIL;
const PER_EMAIL_WINDOW_SECONDS = 15 * 60;

export async function checkLoginEmailRateLimit(email: string): Promise<void> {
  const key = `login-attempts:${email.toLowerCase()}`;
  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, PER_EMAIL_WINDOW_SECONDS);
  }
  if (count > PER_EMAIL_LIMIT) {
    throw new TooManyRequestsError('Too many login attempts for this account, please try again later');
  }
}

export async function resetLoginEmailRateLimit(email: string): Promise<void> {
  await redis.del(`login-attempts:${email.toLowerCase()}`);
}

/** Wraps the async rate-limit check so it composes as normal Express middleware. */
export function loginEmailRateLimiter(req: Request, _res: Response, next: NextFunction) {
  const email = typeof req.body?.email === 'string' ? req.body.email : '';
  if (!email) return next();
  checkLoginEmailRateLimit(email).then(() => next()).catch(next);
}
