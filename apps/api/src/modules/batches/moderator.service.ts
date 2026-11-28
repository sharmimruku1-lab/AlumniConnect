import { avatarFor } from '../../platform/avatar.js';
import { batchLabel } from '../../platform/batchLabel.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../platform/errors/AppError.js';
import { sendAccountDecisionEmail } from '../../platform/mailer/index.js';
import { prisma } from '../../platform/prisma/client.js';
import { recordAudit } from '../admin/audit.js';
import { assertBatchInScope, getModeratorScope, requireModeratorScope, type ModeratorScope } from './moderatorScope.js';

/**
 * What a batch moderator can do, always limited to the batches they moderate:
 * approve classmates who signed up for their batch (rejecting is left to the
 * department admin: a moderator flags instead), handle reports on their batch
 * feed (and department-feed posts by their batch members), remove posts and
 * comments on the batch feed, pin one announcement, and see the batch's
 * members. Every action is written to the audit log with the department, so
 * the department admin can read it.
 */

/** OPEN reports a moderator should review: batch-feed posts, plus department-feed posts by people in their batches. */
function openReportsWhere(scope: ModeratorScope) {
  return {
    status: 'OPEN' as const,
    post: {
      deletedAt: null,
      OR: [
        { community: { batchId: { in: scope.batchIds } } },
        {
          community: { kind: 'DEPARTMENT' as const, department: scope.department },
          author: { profile: { is: { batchId: { in: scope.batchIds } } } },
        },
      ],
    },
  };
}

const PENDING = { role: 'ALUMNI' as const, status: 'EMAIL_VERIFIED' as const, reviewedAt: null };
const ACTIVE_MEMBER = { role: 'ALUMNI' as const, status: 'EMAIL_VERIFIED' as const, reviewedAt: { not: null } };

/** The moderator's batches with what is waiting in each. Empty for someone who moderates nothing. */
export async function myModeration(userId: string) {
  const scope = await getModeratorScope(userId);
  if (scope.batchIds.length === 0) return { batches: [] };

  const batches = await prisma.batch.findMany({ where: { id: { in: scope.batchIds } }, orderBy: { number: 'desc' } });
  const [members, pending, reports] = await Promise.all([
    prisma.alumniProfile.groupBy({ by: ['batchId'], where: { batchId: { in: scope.batchIds }, user: ACTIVE_MEMBER }, _count: true }),
    prisma.alumniProfile.groupBy({ by: ['batchId'], where: { batchId: { in: scope.batchIds }, user: PENDING }, _count: true }),
    prisma.report.findMany({
      where: openReportsWhere(scope),
      select: {
        post: {
          select: {
            community: { select: { batchId: true, kind: true } },
            author: { select: { profile: { select: { batchId: true } } } },
          },
        },
      },
    }),
  ]);
  const byBatch = (rows: { batchId: string | null; _count: number }[]) => new Map(rows.map((r) => [r.batchId, r._count]));
  const memberCount = byBatch(members);
  const pendingCount = byBatch(pending);
  const reportCount = new Map<string, number>();
  for (const r of reports) {
    const batchId = r.post.community.batchId ?? r.post.author.profile?.batchId;
    if (!batchId) continue;
    reportCount.set(batchId, (reportCount.get(batchId) ?? 0) + 1);
  }

  return {
    department: scope.department,
    batches: batches.map((b) => ({
      id: b.id,
      number: b.number,
      label: batchLabel(b.number),
      graduationYear: b.graduationYear,
      memberCount: memberCount.get(b.id) ?? 0,
      pendingCount: pendingCount.get(b.id) ?? 0,
      openReports: reportCount.get(b.id) ?? 0,
    })),
  };
}

// --- Approvals ----------------------------------------------------------------

/** Latest moderator flag per user, for people still waiting. */
async function flagsFor(userIds: string[]) {
  if (userIds.length === 0) return new Map<string, { by: string; note: string | null; at: Date }>();
  const rows = await prisma.adminAuditLog.findMany({
    where: { action: 'USER_FLAGGED', targetUserId: { in: userIds } },
    orderBy: { createdAt: 'desc' },
    include: { actor: { select: { profile: { select: { fullName: true } } } } },
  });
  const map = new Map<string, { by: string; note: string | null; at: Date }>();
  for (const r of rows) {
    if (!map.has(r.targetUserId!)) map.set(r.targetUserId!, { by: r.actor?.profile?.fullName ?? 'A moderator', note: r.details, at: r.createdAt });
  }
  return map;
}
export { flagsFor as moderatorFlagsFor };

export async function listApprovals(userId: string) {
  const scope = await requireModeratorScope(userId);
  const users = await prisma.user.findMany({
    where: { ...PENDING, profile: { is: { batchId: { in: scope.batchIds } } } },
    orderBy: { createdAt: 'asc' },
    include: { profile: { include: { batch: { select: { number: true } } } } },
  });
  const flags = await flagsFor(users.map((u) => u.id));
  return users.map((u) => ({
    id: u.id,
    name: u.profile?.fullName ?? '',
    avatar: avatarFor(u.id, u.profile?.fullName, u.profile?.avatarUrl),
    studentId: u.profile?.studentId ?? '',
    gradYear: u.profile ? String(u.profile.graduationYear) : '',
    batchId: u.profile?.batchId ?? null,
    batch: u.profile?.batch ? batchLabel(u.profile.batch.number) : '',
    signedUpAt: u.createdAt,
    flag: flags.get(u.id) ?? null,
  }));
}

async function loadPendingInScope(scope: ModeratorScope, targetId: string) {
  const target = await prisma.user.findUnique({ where: { id: targetId }, include: { profile: true } });
  if (!target || target.role !== 'ALUMNI' || !target.profile) throw new NotFoundError('User not found');
  assertBatchInScope(scope, target.profile.batchId);
  if (target.status !== 'EMAIL_VERIFIED' || target.reviewedAt) throw new ConflictError('This person is not waiting for approval');
  return target;
}

export async function approve(userId: string, targetId: string) {
  const scope = await requireModeratorScope(userId);
  const target = await loadPendingInScope(scope, targetId);
  await prisma.user.update({ where: { id: targetId }, data: { reviewedAt: new Date(), reviewedById: userId } });
  await recordAudit({ actorId: userId, action: 'USER_APPROVED', targetUserId: targetId, details: 'Approved by batch moderator', department: scope.department });
  await sendAccountDecisionEmail(target.email, target.profile?.fullName ?? 'there', 'approved');
}

/** A moderator can't reject: they pass the decision to the department admin with a note. */
export async function flag(userId: string, targetId: string, note: string) {
  const scope = await requireModeratorScope(userId);
  await loadPendingInScope(scope, targetId);
  await recordAudit({ actorId: userId, action: 'USER_FLAGGED', targetUserId: targetId, details: note, department: scope.department });
}

// --- Reports and the batch feed ------------------------------------------------

export async function listReports(userId: string) {
  const scope = await requireModeratorScope(userId);
  const reports = await prisma.report.findMany({
    where: openReportsWhere(scope),
    orderBy: { createdAt: 'asc' },
    include: {
      reporter: { select: { profile: { select: { fullName: true } } } },
      post: {
        select: {
          id: true,
          text: true,
          createdAt: true,
          author: { select: { id: true, profile: { select: { fullName: true, avatarUrl: true, batch: { select: { number: true } } } } } },
          community: { select: { kind: true, batch: { select: { id: true, number: true } } } },
        },
      },
    },
  });
  return reports.map((r) => {
    const isBatchFeed = r.post.community.kind === 'BATCH';
    const batchNumber = r.post.community.batch?.number ?? r.post.author.profile?.batch?.number;
    return {
      id: r.id,
      reason: r.reason,
      reportedBy: r.reporter.profile?.fullName ?? 'Unknown',
      at: r.createdAt,
      feed: isBatchFeed ? 'batch' : 'department',
      canRemove: true, // Keep (dismiss) or Remove — both available on every report in scope
      batch: batchNumber ? batchLabel(batchNumber) : '',
      post: {
        id: r.post.id,
        text: r.post.text,
        createdAt: r.post.createdAt,
        author: {
          id: r.post.author.id,
          name: r.post.author.profile?.fullName ?? '',
          avatar: avatarFor(r.post.author.id, r.post.author.profile?.fullName, r.post.author.profile?.avatarUrl),
        },
      },
    };
  });
}

/** Loads a post and checks it lives in a batch feed this moderator looks after. */
async function loadPostInScope(scope: ModeratorScope, postId: string) {
  const post = await prisma.post.findUnique({ where: { id: postId }, include: { community: { select: { batchId: true } } } });
  if (!post || post.deletedAt) throw new NotFoundError('Post not found');
  assertBatchInScope(scope, post.community.batchId);
  return post;
}

/** A report the moderator may dismiss: batch-feed post, or department-feed post by someone in their batches. */
async function loadReportInScope(scope: ModeratorScope, reportId: string) {
  const report = await prisma.report.findUnique({
    where: { id: reportId },
    include: {
      post: {
        select: {
          id: true,
          authorId: true,
          deletedAt: true,
          community: { select: { kind: true, batchId: true, department: true } },
          author: { select: { profile: { select: { batchId: true } } } },
        },
      },
    },
  });
  if (!report || report.post.deletedAt) throw new NotFoundError('Report not found');
  const { post } = report;
  const inBatchFeed = post.community.batchId && scope.batchIds.includes(post.community.batchId);
  const inDeptFeedOfMember =
    post.community.kind === 'DEPARTMENT' &&
    post.community.department === scope.department &&
    !!post.author.profile?.batchId &&
    scope.batchIds.includes(post.author.profile.batchId);
  if (!inBatchFeed && !inDeptFeedOfMember) throw new ForbiddenError('This report is outside what you moderate');
  return report;
}

export async function dismissReport(userId: string, reportId: string) {
  const scope = await requireModeratorScope(userId);
  const report = await loadReportInScope(scope, reportId);
  if (report.status !== 'OPEN') throw new ConflictError('This report has already been handled');
  await prisma.report.update({ where: { id: reportId }, data: { status: 'DISMISSED', resolvedById: userId, resolvedAt: new Date() } });
  await recordAudit({ actorId: userId, action: 'REPORT_DISMISSED', targetUserId: report.post.authorId, details: report.reason, department: scope.department });
}

/** Soft-deletes a post and closes every open report on it. */
async function softRemovePost(scope: ModeratorScope, post: { id: string; authorId: string; text: string }, reason?: string) {
  const now = new Date();
  await prisma.$transaction([
    prisma.post.update({ where: { id: post.id }, data: { deletedAt: now, pinnedAt: null } }),
    prisma.report.updateMany({ where: { postId: post.id, status: 'OPEN' }, data: { status: 'REMOVED', resolvedById: scope.userId, resolvedAt: now } }),
  ]);
  await recordAudit({
    actorId: scope.userId,
    action: 'POST_REMOVED',
    targetUserId: post.authorId,
    details: reason || post.text.slice(0, 140),
    department: scope.department,
  });
}

/** Removes a post from the batch feed (used by the batch-feed "…" menu). */
export async function removePost(userId: string, postId: string, reason?: string) {
  const scope = await requireModeratorScope(userId);
  const post = await loadPostInScope(scope, postId);
  await softRemovePost(scope, post, reason);
}

/** Removes the reported post (batch feed or in-scope department feed) and closes the report. */
export async function removeReportedPost(userId: string, reportId: string) {
  const scope = await requireModeratorScope(userId);
  const report = await loadReportInScope(scope, reportId);
  if (report.status !== 'OPEN') throw new ConflictError('This report has already been handled');
  const post = await prisma.post.findUniqueOrThrow({ where: { id: report.postId }, select: { id: true, authorId: true, text: true } });
  await softRemovePost(scope, post, report.reason);
}

/** One pinned post per batch feed: pinning a post unpins the previous one. */
export async function pinPost(userId: string, postId: string) {
  const scope = await requireModeratorScope(userId);
  const post = await loadPostInScope(scope, postId);
  await prisma.$transaction([
    prisma.post.updateMany({ where: { communityId: post.communityId, pinnedAt: { not: null } }, data: { pinnedAt: null } }),
    prisma.post.update({ where: { id: postId }, data: { pinnedAt: new Date() } }),
  ]);
  await recordAudit({ actorId: userId, action: 'POST_PINNED', targetUserId: post.authorId, details: post.text.slice(0, 140), department: scope.department });
}

export async function unpinPost(userId: string, postId: string) {
  const scope = await requireModeratorScope(userId);
  const post = await loadPostInScope(scope, postId);
  if (!post.pinnedAt) return;
  await prisma.post.update({ where: { id: postId }, data: { pinnedAt: null } });
  await recordAudit({ actorId: userId, action: 'POST_UNPINNED', targetUserId: post.authorId, details: post.text.slice(0, 140), department: scope.department });
}

export async function removeComment(userId: string, commentId: string) {
  const scope = await requireModeratorScope(userId);
  const comment = await prisma.comment.findUnique({ where: { id: commentId } });
  if (!comment || comment.deletedAt) throw new NotFoundError('Comment not found');
  await loadPostInScope(scope, comment.postId);
  await prisma.comment.update({ where: { id: commentId }, data: { deletedAt: new Date() } });
  await recordAudit({ actorId: userId, action: 'COMMENT_REMOVED', targetUserId: comment.authorId, details: comment.text.slice(0, 140), department: scope.department });
}

// --- Members --------------------------------------------------------------------

export async function listMembers(userId: string, batchId: string) {
  const scope = await requireModeratorScope(userId);
  assertBatchInScope(scope, batchId);
  const [members, moderators] = await Promise.all([
    prisma.user.findMany({
      where: { ...ACTIVE_MEMBER, profile: { is: { batchId } } },
      select: { id: true, profile: { select: { fullName: true, avatarUrl: true, jobTitle: true, currentCompany: true, graduationYear: true } } },
      orderBy: { profile: { fullName: 'asc' } },
    }),
    prisma.batchModerator.findMany({ where: { batchId }, select: { userId: true } }),
  ]);
  const modIds = new Set(moderators.map((m) => m.userId));
  return members.map((u) => ({
    id: u.id,
    name: u.profile?.fullName ?? '',
    avatar: avatarFor(u.id, u.profile?.fullName, u.profile?.avatarUrl),
    title: u.profile?.jobTitle ? `${u.profile.jobTitle}${u.profile.currentCompany ? ` @ ${u.profile.currentCompany}` : ''}` : (u.profile?.currentCompany ?? ''),
    gradYear: u.profile ? String(u.profile.graduationYear) : '',
    isModerator: modIds.has(u.id),
  }));
}
