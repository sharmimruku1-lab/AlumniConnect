import { env } from '../../platform/config/env.js';
import { logger } from '../../platform/logger/index.js';
import { sendEmail } from '../../platform/mailer/index.js';
import { prisma } from '../../platform/prisma/client.js';
import { once } from '../../platform/throttle.js';
import { recipientFor } from './preferences.service.js';
import { type EmailCategory, unsubscribeUrl } from './unsubscribeToken.js';

/**
 * Optional ("social") emails. Each helper checks that the recipient is an
 * active member who hasn't opted out, adds the unsubscribe link, and never
 * throws — a failed email must not fail the connection request/comment/etc.
 */
async function send(
  userId: string,
  category: EmailCategory,
  build: (recipientName: string) => { subject: string; heading: string; paragraphs: string[]; ctaLabel: string; ctaPath: string },
) {
  try {
    const r = await recipientFor(userId, category);
    if (!r) return;
    const c = build(r.name);
    await sendEmail(r.email, c.subject, {
      heading: c.heading,
      paragraphs: c.paragraphs,
      cta: { label: c.ctaLabel, url: `${env.APP_URL}${c.ctaPath}` },
      unsubscribeUrl: unsubscribeUrl(userId, category),
    });
  } catch (err) {
    logger.error({ userId, category, err: (err as Error).message }, '[email] social email failed');
  }
}

export const emailConnectionRequest = (addresseeId: string, requesterName: string) =>
  send(addresseeId, 'connections', (name) => ({
    subject: `${requesterName} wants to connect with you`,
    heading: 'New connection request',
    paragraphs: [`Hi ${name}, ${requesterName} sent you a connection request.`],
    ctaLabel: 'View request',
    ctaPath: '/app/network',
  }));

export const emailConnectionAccepted = (requesterId: string, accepterName: string) =>
  send(requesterId, 'connections', (name) => ({
    subject: `${accepterName} accepted your connection request`,
    heading: 'You are now connected',
    paragraphs: [`Hi ${name}, ${accepterName} accepted your connection request. You can message each other now.`],
    ctaLabel: 'Open my network',
    ctaPath: '/app/network',
  }));

export const emailReferralRequest = (posterId: string, jobTitle: string, requesterName: string) =>
  send(posterId, 'referrals', (name) => ({
    subject: `${requesterName} asked for a referral to "${jobTitle}"`,
    heading: 'New referral request',
    paragraphs: [`Hi ${name}, ${requesterName} asked you for a referral for your job post "${jobTitle}".`],
    ctaLabel: 'View on the job board',
    ctaPath: '/app/jobs',
  }));

/** Comments are noisy, so even opted-in members get at most one email per post per hour. */
export async function emailCommentBatched(authorId: string, postId: string, commenterName: string) {
  try {
    if (!(await recipientFor(authorId, 'comments'))) return;
    if (!(await once(`email:comment:${postId}`, 3600))) return;
    await send(authorId, 'comments', (name) => ({
      subject: `${commenterName} commented on your post`,
      heading: 'New comment on your post',
      paragraphs: [`Hi ${name}, ${commenterName} commented on your post. There may be more comments since.`],
      ctaLabel: 'See the discussion',
      ctaPath: '/app/feed',
    }));
  } catch (err) {
    logger.error({ postId, err: (err as Error).message }, '[email] comment email failed');
  }
}

/**
 * A chat message only triggers an email if the recipient still hasn't opened
 * the thread after MESSAGE_EMAIL_DELAY_MINUTES, and then at most once per
 * conversation per hour. (Timers live in this process: a restart drops
 * pending ones, which only means a skipped courtesy email.)
 */
export function scheduleUnreadMessageEmail(messageId: string) {
  const delay = env.MESSAGE_EMAIL_DELAY_MINUTES;
  if (delay <= 0) return;
  setTimeout(() => void emailIfStillUnread(messageId), delay * 60_000).unref();
}

export async function emailIfStillUnread(messageId: string) {
  try {
    const m = await prisma.message.findUnique({
      where: { id: messageId },
      include: { conversation: true, sender: { select: { profile: { select: { fullName: true } } } } },
    });
    if (!m) return;
    const c = m.conversation;
    const recipientIsA = c.userAId !== m.senderId;
    const recipientId = recipientIsA ? c.userAId : c.userBId;
    const lastRead = recipientIsA ? c.userALastReadAt : c.userBLastReadAt;
    if (lastRead && lastRead >= m.createdAt) return; // they've seen it

    if (!(await recipientFor(recipientId, 'messages'))) return;
    if (!(await once(`email:message:${c.id}:${recipientId}`, 3600))) return;
    const sender = m.sender.profile?.fullName ?? 'Someone';
    await send(recipientId, 'messages', (name) => ({
      subject: `${sender} sent you a message`,
      heading: 'You have an unread message',
      paragraphs: [`Hi ${name}, ${sender} sent you a message that you haven't read yet.`],
      ctaLabel: 'Open messages',
      ctaPath: `/app/messages?c=${c.id}`,
    }));
  } catch (err) {
    logger.error({ messageId, err: (err as Error).message }, '[email] unread message email failed');
  }
}
