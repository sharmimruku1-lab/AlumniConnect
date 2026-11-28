import { avatarFor } from '../../platform/avatar.js';
import { revokeAllFamilies } from '../../platform/auth/refreshTokenStore.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../platform/errors/AppError.js';
import { prisma } from '../../platform/prisma/client.js';
import { assertDepartmentInScope, getDepartmentScope } from './adminScope.js';
import { sendAccountDecisionEmail } from '../../platform/mailer/index.js';
import { recordAudit } from './audit.js';
import { batchLabel } from '../../platform/batchLabel.js';

export type UserStatusFilter = 'active' | 'pending' | 'suspended' | 'unverified';

const LIST_SELECT = {
  id: true,
  email: true,
  status: true,
  reviewedAt: true,
  createdAt: true,
  profile: {
    select: {
      fullName: true, avatarUrl: true, department: true, graduationYear: true, studentId: true, jobTitle: true, currentCompany: true,
      batchId: true, batch: { select: { number: true } },
    },
  },
} as const;

function statusOf(u: { status: string; reviewedAt: Date | null }): UserStatusFilter {
  if (u.status === 'SUSPENDED') return 'suspended';
  if (u.status === 'REGISTERED') return 'unverified';
  return u.reviewedAt ? 'active' : 'pending';
}

function toRow(u: { id: string; email: string; status: string; reviewedAt: Date | null; createdAt: Date; profile: {
  fullName: string; avatarUrl: string | null; department: string; graduationYear: number; studentId: string | null; jobTitle: string | null; currentCompany: string | null;
  batchId: string | null; batch: { number: number } | null } | null }) {
  return {
    id: u.id,
    name: u.profile?.fullName ?? '',
    email: u.email,
    avatar: avatarFor(u.id, u.profile?.fullName, u.profile?.avatarUrl),
    department: u.profile?.department ?? '',
    gradYear: u.profile ? String(u.profile.graduationYear) : '',
    batchId: u.profile?.batchId ?? null,
    batch: u.profile?.batch ? batchLabel(u.profile.batch.number) : null,
    studentId: u.profile?.studentId ?? '',
    title: u.profile?.jobTitle ? `${u.profile.jobTitle}${u.profile.currentCompany ? ` @ ${u.profile.currentCompany}` : ''}` : (u.profile?.currentCompany ?? ''),
    state: statusOf(u),
    joinedAt: u.createdAt,
  };
}

export async function listUsers(
  actor: { sub: string; universityId: string },
  q: { q?: string; state?: UserStatusFilter; department?: string; batch?: string; cursor?: string; limit: number },
) {
  const scope = await getDepartmentScope(actor.sub);
  const department = scope.managedDepartment; // always pinned to the admin's own department

  const stateWhere = {
    active: { status: 'EMAIL_VERIFIED' as const, reviewedAt: { not: null } },
    pending: { status: 'EMAIL_VERIFIED' as const, reviewedAt: null },
    suspended: { status: 'SUSPENDED' as const },
    unverified: { status: 'REGISTERED' as const },
  };
  const contains = (v: string) => ({ contains: v, mode: 'insensitive' as const });

  const users = await prisma.user.findMany({
    where: {
      universityId: actor.universityId,
      role: 'ALUMNI',
      ...(q.state ? stateWhere[q.state] : {}),
      // batch: a batch id, or "none" for members not placed in a batch yet
      profile: { is: { department, ...(q.batch ? { batchId: q.batch === 'none' ? null : q.batch } : {}) } },
      ...(q.q
        ? { OR: [{ email: contains(q.q) }, { profile: { is: { fullName: contains(q.q) } } }, { profile: { is: { studentId: contains(q.q) } } }] }
        : {}),
    },
    select: LIST_SELECT,
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    take: q.limit + 1,
    ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
  });

  const hasMore = users.length > q.limit;
  const page = hasMore ? users.slice(0, q.limit) : users;
  return { data: page.map(toRow), nextCursor: hasMore ? page[page.length - 1]!.id : null };
}

export async function loadUserInScope(actorId: string, targetId: string) {
  const scope = await getDepartmentScope(actorId);
  const target = await prisma.user.findUnique({ where: { id: targetId }, select: { ...LIST_SELECT, role: true } });
  if (!target || !target.profile) throw new NotFoundError('User not found');
  // Admin accounts are managed through /admin/admins, never as ordinary users.
  if (target.role !== 'ALUMNI') throw new ForbiddenError('Admin accounts are managed from the Administrators panel');
  assertDepartmentInScope(scope, target.profile.department);
  return target;
}

export async function getUserDetail(actorId: string, targetId: string) {
  const target = await loadUserInScope(actorId, targetId);
  const full = await prisma.alumniProfile.findUnique({ where: { userId: targetId } });

  const [posts, comments, connections, jobs, reportsAgainst, history] = await Promise.all([
    prisma.post.count({ where: { authorId: targetId, deletedAt: null } }),
    prisma.comment.count({ where: { authorId: targetId } }),
    prisma.connection.count({ where: { status: 'ACCEPTED', OR: [{ requesterId: targetId }, { addresseeId: targetId }] } }),
    prisma.jobPost.count({ where: { postedById: targetId } }),
    prisma.report.count({ where: { post: { authorId: targetId } } }),
    prisma.adminAuditLog.findMany({
      where: { targetUserId: targetId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { actor: { select: { profile: { select: { fullName: true } } } } },
    }),
  ]);

  return {
    ...toRow(target),
    phone: full?.phone ?? null,
    city: full?.city ?? null,
    country: full?.country ?? null,
    activity: { posts, comments, connections, jobs, reportsAgainst },
    history: history.map((h) => ({
      id: h.id,
      action: h.action,
      details: h.details,
      actor: h.actor?.profile?.fullName ?? 'Deleted admin',
      at: h.createdAt,
    })),
  };
}

export async function suspendUser(actorId: string, targetId: string, reason: string) {
  const target = await loadUserInScope(actorId, targetId);
  if (target.status === 'SUSPENDED') throw new ConflictError('This user is already suspended');
  await prisma.user.update({ where: { id: targetId }, data: { status: 'SUSPENDED' } });
  await revokeAllFamilies(targetId); // end their sessions; the gate blocks any live access token
  await recordAudit({ actorId, action: 'USER_SUSPENDED', targetUserId: targetId, details: reason, department: target.profile?.department });
  await sendAccountDecisionEmail(target.email, target.profile?.fullName ?? 'there', 'suspended'); // never includes the reason
}

/** Lifts a suspension. Also approves the account, so a previously rejected applicant is let in. */
export async function reactivateUser(actorId: string, targetId: string, note?: string) {
  const target = await loadUserInScope(actorId, targetId);
  if (target.status !== 'SUSPENDED') throw new ConflictError('This user is not suspended');
  await prisma.user.update({
    where: { id: targetId },
    data: { status: 'EMAIL_VERIFIED', reviewedAt: target.reviewedAt ?? new Date(), reviewedById: actorId },
  });
  await recordAudit({ actorId, action: 'USER_REACTIVATED', targetUserId: targetId, details: note, department: target.profile?.department });
  await sendAccountDecisionEmail(target.email, target.profile?.fullName ?? 'there', 'reactivated');
}
