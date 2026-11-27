import { redis } from './redis/client.js';

/**
 * True the first time it's called for `key` within `seconds`, false after.
 * Used to rate-limit emails (one per address per minute, one per department
 * per hour, ...). Fails open: if Redis is unavailable we'd rather send.
 */
export async function once(key: string, seconds: number): Promise<boolean> {
  try {
    return (await redis.set(`throttle:${key}`, '1', 'EX', seconds, 'NX')) === 'OK';
  } catch {
    return true;
  }
}
