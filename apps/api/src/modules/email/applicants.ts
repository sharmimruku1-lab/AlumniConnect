import { logger } from '../../platform/logger/index.js';
import { sendPendingApplicantsEmail } from '../../platform/mailer/index.js';
import { prisma } from '../../platform/prisma/client.js';
import { once } from '../../platform/throttle.js';
import { batchLabel } from '../../platform/batchLabel.js';
import { notify } from '../notifications/notifications.service.js';

const pendingCount = (department: string) =>
  prisma.user.count({
    where: { role: 'ALUMNI', status: 'EMAIL_VERIFIED', reviewedAt: null, profile: { is: { department } } },
  });

const activeAdmins = (department: string) =>
  prisma.user.findMany({
    where: { role: 'DEPT_ADMIN', status: 'EMAIL_VERIFIED', managedDepartment: department },
    select: { email: true, profile: { select: { fullName: true } } },
  });

/**
 * Called when someone finishes email verification and becomes "pending".
 * Tells the department's active admins — the first applicant right away, then
 * at most one email per department per hour (showing the current count).
 */
export async function notifyAdminsOfApplicant(department: string) {
  try {
    if (!(await once(`email:pending:${department}`, 3600))) return;
    const [count, admins] = await Promise.all([pendingCount(department), activeAdmins(department)]);
    if (count === 0) return;
    await Promise.all(admins.map((a) => sendPendingApplicantsEmail(a.email, a.profile?.fullName ?? 'there', department, count, false)));
  } catch (err) {
    logger.error({ department, err: (err as Error).message }, '[email] applicant notice failed');
  }
}

/**
 * Also tells the new applicant's batch moderators, in the app (no email: they
 * are members, and a batch's sign-ups come in bursts).
 */
export async function notifyModeratorsOfApplicant(applicantId: string) {
  try {
    const profile = await prisma.alumniProfile.findUnique({
      where: { userId: applicantId },
      select: { fullName: true, batch: { select: { number: true, moderators: { select: { userId: true } } } } },
    });
    if (!profile?.batch) return;
    const label = batchLabel(profile.batch.number);
    await Promise.all(
      profile.batch.moderators.map((m) =>
        notify(m.userId, 'MODERATOR_UPDATE', `${profile.fullName} signed up for the ${label} and is waiting for approval`, '/app/moderate'),
      ),
    );
  } catch (err) {
    logger.error({ applicantId, err: (err as Error).message }, '[moderation] applicant notice failed');
  }
}

/** The daily reminder: for each department with people still pending, remind its admins. */
export async function runDailyDigest(dayKey: string) {
  const groups = await prisma.alumniProfile.groupBy({
    by: ['department'],
    where: { user: { role: 'ALUMNI', status: 'EMAIL_VERIFIED', reviewedAt: null } },
    _count: { _all: true },
  });
  for (const g of groups) {
    if (!(await once(`email:digest:${g.department}:${dayKey}`, 23 * 3600))) continue; // once per department per day
    const admins = await activeAdmins(g.department);
    await Promise.all(admins.map((a) => sendPendingApplicantsEmail(a.email, a.profile?.fullName ?? 'there', g.department, g._count._all, true)));
  }
}
