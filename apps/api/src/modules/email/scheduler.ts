import { env } from '../../platform/config/env.js';
import { logger } from '../../platform/logger/index.js';
import { runDailyDigest } from './applicants.js';

/** Milliseconds until the next occurrence of `hour`:00 in `timeZone`. */
export function msUntilNextRun(hour: number, timeZone: string, now = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const nowSeconds = get('hour') * 3600 + get('minute') * 60 + get('second');
  let delta = hour * 3600 - nowSeconds;
  if (delta <= 0) delta += 24 * 3600;
  return delta * 1000;
}

const dayKey = (timeZone: string) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date()); // YYYY-MM-DD

/** Starts the once-a-day reminder loop. Called from the API entrypoint only — never in tests. */
export function startEmailScheduler() {
  const arm = () => {
    setTimeout(async () => {
      try {
        await runDailyDigest(dayKey(env.DIGEST_TIMEZONE));
        logger.info('[email] daily approval reminder sent');
      } catch (err) {
        logger.error({ err: (err as Error).message }, '[email] daily reminder failed');
      }
      arm();
    }, msUntilNextRun(env.DIGEST_HOUR, env.DIGEST_TIMEZONE)).unref();
  };
  arm();
  logger.info(`[email] daily reminder scheduled for ${String(env.DIGEST_HOUR).padStart(2, '0')}:00 ${env.DIGEST_TIMEZONE}`);
}
