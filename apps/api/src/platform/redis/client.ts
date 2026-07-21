import { Redis } from 'ioredis';
import { env } from '../config/env.js';

/**
 * Single shared Redis connection. Used for: refresh-token rotation storage
 * (platform/auth/refreshTokenStore.ts) and login rate-limit counters
 * (middleware/rateLimiters.ts).
 */
export const redis = new Redis(env.REDIS_URL, {
  lazyConnect: false,
  maxRetriesPerRequest: 3,
});
