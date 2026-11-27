import { prisma } from '../../platform/prisma/client.js';
import type { EmailCategory } from './unsubscribeToken.js';

export type EmailPrefs = Record<EmailCategory, boolean>;
const DEFAULTS: EmailPrefs = { connections: true, referrals: true, messages: true, comments: false };

export async function getPreferences(userId: string): Promise<EmailPrefs> {
  const row = await prisma.emailPreference.findUnique({ where: { userId } });
  return row ? { connections: row.connections, referrals: row.referrals, messages: row.messages, comments: row.comments } : { ...DEFAULTS };
}

export async function updatePreferences(userId: string, patch: Partial<EmailPrefs>): Promise<EmailPrefs> {
  const row = await prisma.emailPreference.upsert({ where: { userId }, update: patch, create: { userId, ...patch } });
  return { connections: row.connections, referrals: row.referrals, messages: row.messages, comments: row.comments };
}

/**
 * Optional emails go only to active, approved MEMBERS who haven't opted out.
 * (Admin accounts are admin-only and never get social email.)
 */
export async function recipientFor(userId: string, category: EmailCategory) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, role: true, status: true, reviewedAt: true, profile: { select: { fullName: true } } },
  });
  if (!user || user.role !== 'ALUMNI' || user.status !== 'EMAIL_VERIFIED' || user.reviewedAt === null) return null;
  if (!(await getPreferences(userId))[category]) return null;
  return { email: user.email, name: user.profile?.fullName ?? 'there' };
}
