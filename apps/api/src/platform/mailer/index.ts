import { env } from '../config/env.js';
import { logger } from '../logger/index.js';
import { prisma } from '../prisma/client.js';
import { render, type EmailContent } from './templates.js';
import { deliver } from './transport.js';

export { getOutbox, clearOutbox } from './outbox.js';

let brandCache: { name: string; at: number } | null = null;
/** The university's name for email headers/footers (cached for 10 minutes). */
async function brandName(): Promise<string> {
  if (brandCache && Date.now() - brandCache.at < 10 * 60_000) return brandCache.name;
  const uni = await prisma.university.findFirst({ orderBy: { createdAt: 'asc' } }).catch(() => null);
  brandCache = { name: uni?.name ?? 'AlumniConnect', at: Date.now() };
  return brandCache.name;
}

/** Builds and hands off one email. Never throws — a mail problem must not break the action that triggered it. */
export async function sendEmail(to: string, subject: string, content: EmailContent): Promise<void> {
  try {
    const brand = await brandName();
    const { html, text } = render(brand, content);
    deliver({
      to,
      subject,
      html,
      text,
      headers: content.unsubscribeUrl
        ? { 'List-Unsubscribe': `<${content.unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
        : undefined,
    });
  } catch (err) {
    logger.error({ to, subject, err: (err as Error).message }, '[mailer] could not build email');
  }
}

const link = (path: string) => `${env.APP_URL}${path}`;

// --- Account emails: always sent --------------------------------------------

export async function sendVerificationCodeEmail(to: string, code: string) {
  await sendEmail(to, `Your verification code: ${code}`, {
    heading: 'Verify your email',
    paragraphs: [`Your verification code is ${code}.`, 'Enter it on the sign-up page to confirm your email address.'],
    note: 'The code is valid for 15 minutes. If you did not sign up, you can ignore this email.',
  });
}

export async function sendPasswordResetEmail(to: string, token: string) {
  await sendEmail(to, 'Reset your password', {
    heading: 'Reset your password',
    paragraphs: ['We received a request to reset your password. Use the button below to choose a new one.'],
    cta: { label: 'Choose a new password', url: link(`/reset-password?token=${encodeURIComponent(token)}`) },
    note: 'This link is valid for 1 hour and can be used once. If you did not ask for this, you can ignore this email.',
  });
}

export async function sendAdminInviteEmail(to: string, name: string, department: string | null, token: string, reissued: boolean) {
  await sendEmail(to, reissued ? 'Set a new password for your admin account' : 'You have been made a department admin', {
    heading: reissued ? 'Set a new password' : `Welcome, ${name}`,
    paragraphs: reissued
      ? ['A super admin has asked you to set a new password for your administrator account. Your old password no longer works.']
      : [
          department
            ? `You have been added as an administrator of the ${department} department. You will approve and manage the people in your department.`
            : "You have been added as a department administrator. A super admin will assign you a department; you'll get an email when they do.",
          'Choose your password to get started.',
        ],
    cta: { label: 'Set my password', url: link(`/reset-password?token=${encodeURIComponent(token)}&invite=1`) },
    note: 'This link is valid for 7 days and can be used once.',
  });
}

/** Sent when an existing admin is assigned to (or moved to) a department. */
export async function sendAdminAssignedEmail(to: string, name: string, department: string, invitationPending: boolean) {
  await sendEmail(to, `You now manage the ${department} department`, {
    heading: `You're the admin of ${department}`,
    paragraphs: [
      `Hi ${name}, a super admin has assigned you to the ${department} department. You'll approve new members from ${department} and manage its people.`,
      invitationPending
        ? 'You still need to set your password: use the button in your invitation email first.'
        : 'Log in to see who is waiting for approval.',
    ],
    cta: invitationPending ? undefined : { label: 'Open the admin dashboard', url: link('/app/admin?tab=approvals') },
  });
}

/** A department admin added or removed someone as a batch moderator. */
export async function sendModeratorEmail(to: string, name: string, batch: string, department: string, change: 'added' | 'removed') {
  if (change === 'added') {
    await sendEmail(to, `You're now a moderator of the ${batch}`, {
      heading: `You moderate the ${batch}`,
      paragraphs: [
        `Hi ${name}, your ${department} department admin has made you a moderator of the ${batch}.`,
        'You can approve classmates who sign up for your batch, handle reported posts in the batch feed, and pin announcements. Anything you are unsure about, flag to your department admin.',
      ],
      cta: { label: 'Open Moderation', url: link('/app/moderate') },
    });
  } else {
    await sendEmail(to, `You're no longer a moderator of the ${batch}`, {
      heading: 'Moderator role ended',
      paragraphs: [`Hi ${name}, your ${department} department admin has removed your moderator role for the ${batch}. Thank you for looking after your batch.`],
    });
  }
}

export type AccountDecision = 'approved' | 'declined' | 'suspended' | 'reactivated';

/** Decision emails deliberately never include the admin's reason or name. */
export async function sendAccountDecisionEmail(to: string, name: string, decision: AccountDecision) {
  const copy: Record<AccountDecision, { subject: string; heading: string; paragraphs: string[]; cta?: boolean }> = {
    approved: {
      subject: 'Your account has been approved',
      heading: "You're in!",
      paragraphs: [`Hi ${name}, your account has been approved. You can now use the alumni network: connect with classmates, join your communities, and more.`],
      cta: true,
    },
    declined: {
      subject: "Your application wasn't approved",
      heading: "Your application wasn't approved",
      paragraphs: [`Hi ${name}, your department administrator was not able to approve your account. If you think this is a mistake, please contact your department directly.`],
    },
    suspended: {
      subject: 'Your account has been suspended',
      heading: 'Your account has been suspended',
      paragraphs: [`Hi ${name}, an administrator has suspended your account, so you can't log in right now. Please contact your department administrator if you have questions.`],
    },
    reactivated: {
      subject: 'Your account is active again',
      heading: 'Welcome back',
      paragraphs: [`Hi ${name}, your account has been reactivated. You can log in again.`],
      cta: true,
    },
  };
  const c = copy[decision];
  await sendEmail(to, c.subject, {
    heading: c.heading,
    paragraphs: c.paragraphs,
    cta: c.cta ? { label: 'Log in', url: link('/login') } : undefined,
  });
}

export async function sendPendingApplicantsEmail(to: string, adminName: string, department: string, count: number, daily: boolean) {
  const who = count === 1 ? '1 person is' : `${count} people are`;
  await sendEmail(to, `${who} waiting for approval in ${department}`, {
    heading: daily ? 'Daily reminder: approvals waiting' : 'New applicant waiting',
    paragraphs: [`Hi ${adminName}, ${who} waiting for approval in ${department}. They can't use the network until you review them.`],
    cta: { label: 'Review applicants', url: link('/app/admin') },
  });
}
