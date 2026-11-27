import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../../platform/config/env.js';

export type EmailCategory = 'connections' | 'referrals' | 'messages' | 'comments';
export const EMAIL_CATEGORIES: EmailCategory[] = ['connections', 'referrals', 'messages', 'comments'];

const sign = (payload: string) => createHmac('sha256', env.JWT_ACCESS_SECRET).update(`unsubscribe:${payload}`).digest('base64url');

/** A signed, expiry-free token so the unsubscribe link works with one click and no login. */
export function makeUnsubscribeToken(userId: string, category: EmailCategory): string {
  const payload = Buffer.from(`${userId}:${category}`).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function readUnsubscribeToken(token: string): { userId: string; category: EmailCategory } | null {
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = sign(payload);
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  const [userId, category] = Buffer.from(payload, 'base64url').toString().split(':');
  if (!userId || !EMAIL_CATEGORIES.includes(category as EmailCategory)) return null;
  return { userId, category: category as EmailCategory };
}

export function unsubscribeUrl(userId: string, category: EmailCategory): string {
  return `${env.API_URL}/api/v1/email/unsubscribe?token=${makeUnsubscribeToken(userId, category)}`;
}
