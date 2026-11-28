import { Prisma } from '@prisma/client';
import { avatarFor } from '../../platform/avatar.js';
import { batchLabel } from '../../platform/batchLabel.js';
import { ConflictError, NotFoundError, ValidationError } from '../../platform/errors/AppError.js';
import { sendModeratorEmail } from '../../platform/mailer/index.js';
import { prisma } from '../../platform/prisma/client.js';
import { getDepartmentScope } from '../admin/adminScope.js';
import { recordAudit } from '../admin/audit.js';
import { loadUserInScope } from '../admin/users.service.js';
import { notify } from '../notifications/notifications.service.js';

/**
 * Department admins' side of batches: creating and editing a department's
 * batches, choosing their moderators, and placing members in a batch.
 * Everything is pinned to the admin's own department (getDepartmentScope).
 */

/** Approved, active members — the people a batch "has". */
const ACTIVE_MEMBER = { role: 'ALUMNI' as const, status: 'EMAIL_VERIFIED' as const, reviewedAt: { not: null } };

async function loadBatchInScope(actorId: string, batchId: string) {
  const { managedDepartment } = await getDepartmentScope(actorId);
  const batch = await prisma.batch.findUnique({ where: { id: batchId } });
  if (!batch || batch.department !== managedDepartment) throw new NotFoundError('Batch not found');
  return { batch, department: managedDepartment };
}

export async function listBatches(actorId: string) {
  const { managedDepartment } = await getDepartmentScope(actorId);
  const batches = await prisma.batch.findMany({
    where: { department: managedDepartment },
    orderBy: { number: 'desc' },
    include: {
      moderators: {
        orderBy: { createdAt: 'asc' },
        include: { user: { select: { id: true, profile: { select: { fullName: true, avatarUrl: true } } } } },
      },
      community: { select: { id: true } },
    },
  });
  const ids = batches.map((b) => b.id);

  const [members, anyone, posts, pending, reports] = await Promise.all([
    prisma.alumniProfile.groupBy({ by: ['batchId'], where: { batchId: { in: ids }, user: ACTIVE_MEMBER }, _count: true }),
    // Anyone at all (suspended and unverified included) — a batch with people in it can't be deleted.
    prisma.alumniProfile.groupBy({ by: ['batchId'], where: { batchId: { in: ids } }, _count: true }),
    prisma.post.groupBy({ by: ['communityId'], where: { community: { batchId: { in: ids } } }, _count: true }),
    prisma.alumniProfile.groupBy({
      by: ['batchId'],
      where: { batchId: { in: ids }, user: { role: 'ALUMNI', status: 'EMAIL_VERIFIED', reviewedAt: null } },
      _count: true,
    }),
    prisma.report.findMany({
      where: { status: 'OPEN', post: { community: { batchId: { in: ids } } } },
      select: { post: { select: { community: { select: { batchId: true } } } } },
    }),
  ]);
  const countBy = (rows: { batchId: string | null; _count: number }[]) => new Map(rows.map((r) => [r.batchId, r._count]));
  const memberCount = countBy(members);
  const peopleCount = countBy(anyone);
  const postCommunities = new Set(posts.map((p) => p.communityId));
  const pendingCount = countBy(pending);
  const reportCount = new Map<string, number>();
  for (const r of reports) {
    const id = r.post.community.batchId!;
    reportCount.set(id, (reportCount.get(id) ?? 0) + 1);
  }

  const unplaced = await prisma.alumniProfile.count({ where: { department: managedDepartment, batchId: null, user: { role: 'ALUMNI', status: { not: 'SUSPENDED' } } } });

  return {
    unplacedMembers: unplaced,
    batches: batches.map((b) => ({
      id: b.id,
      number: b.number,
      label: batchLabel(b.number),
      graduationYear: b.graduationYear,
      archived: !!b.archivedAt,
      memberCount: memberCount.get(b.id) ?? 0,
      pendingCount: pendingCount.get(b.id) ?? 0,
      openReports: reportCount.get(b.id) ?? 0,
      /** Only an empty batch (nobody in it, nothing posted) can be deleted; otherwise it is archived. */
      canDelete: !peopleCount.get(b.id) && !(b.community && postCommunities.has(b.community.id)),
      moderators: b.moderators.map((m) => ({
        id: m.user.id,
        name: m.user.profile?.fullName ?? '',
        avatar: avatarFor(m.user.id, m.user.profile?.fullName, m.user.profile?.avatarUrl),
        since: m.createdAt,
      })),
    })),
  };
}

function rethrowDuplicate(err: unknown, number: number): never {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    throw new ConflictError(`The ${batchLabel(number)} already exists in this department`);
  }
  throw err;
}

export async function createBatch(actor: { sub: string; universityId: string }, input: { number: number; graduationYear?: number | null }) {
  const { managedDepartment } = await getDepartmentScope(actor.sub);
  try {
    const batch = await prisma.batch.create({
      data: { universityId: actor.universityId, department: managedDepartment, number: input.number, graduationYear: input.graduationYear ?? null },
    });
    await recordAudit({ actorId: actor.sub, action: 'BATCH_CREATED', details: batchLabel(batch.number), department: managedDepartment });
    return { id: batch.id, number: batch.number, label: batchLabel(batch.number) };
  } catch (err) {
    rethrowDuplicate(err, input.number);
  }
}

export async function updateBatch(
  actorId: string,
  batchId: string,
  input: { number?: number; graduationYear?: number | null; archived?: boolean },
) {
  const { batch, department } = await loadBatchInScope(actorId, batchId);
  const data: Prisma.BatchUpdateInput = {};
  if (input.number !== undefined && input.number !== batch.number) data.number = input.number;
  if (input.graduationYear !== undefined) data.graduationYear = input.graduationYear;
  if (input.archived !== undefined && input.archived !== !!batch.archivedAt) data.archivedAt = input.archived ? new Date() : null;

  try {
    const updated = await prisma.batch.update({ where: { id: batchId }, data });
    const label = batchLabel(updated.number);
    if (data.archivedAt !== undefined) {
      await recordAudit({ actorId, action: input.archived ? 'BATCH_ARCHIVED' : 'BATCH_RESTORED', details: label, department });
    }
    if (data.number !== undefined || data.graduationYear !== undefined) {
      const was = batchLabel(batch.number);
      await recordAudit({ actorId, action: 'BATCH_UPDATED', details: was === label ? label : `${was} → ${label}`, department });
    }
    return { id: updated.id, number: updated.number, label, graduationYear: updated.graduationYear, archived: !!updated.archivedAt };
  } catch (err) {
    rethrowDuplicate(err, input.number ?? batch.number);
  }
}

/** Only an empty batch (no members, nothing posted in its feed) can be deleted; otherwise archive it. */
export async function deleteBatch(actorId: string, batchId: string) {
  const { batch, department } = await loadBatchInScope(actorId, batchId);
  const [members, posts] = await Promise.all([
    prisma.alumniProfile.count({ where: { batchId } }),
    prisma.post.count({ where: { community: { batchId } } }),
  ]);
  if (members > 0 || posts > 0) {
    throw new ConflictError(`The ${batchLabel(batch.number)} has ${members > 0 ? 'members' : 'posts'}, so it can't be deleted. Archive it instead.`);
  }
  await prisma.batch.delete({ where: { id: batchId } });
  await recordAudit({ actorId, action: 'BATCH_DELETED', details: batchLabel(batch.number), department });
}

/**
 * People who could moderate this batch: approved, active members of the
 * department who don't already moderate it. Members of the batch itself come
 * first — they know their classmates.
 */
export async function listModeratorCandidates(actorId: string, batchId: string, q?: string) {
  const { batch, department } = await loadBatchInScope(actorId, batchId);
  const users = await prisma.user.findMany({
    where: {
      ...ACTIVE_MEMBER,
      profile: { is: { department, ...(q ? { fullName: { contains: q, mode: 'insensitive' } } : {}) } },
      moderatedBatches: { none: { batchId } },
    },
    select: {
      id: true,
      profile: { select: { fullName: true, avatarUrl: true, batchId: true, batch: { select: { number: true } } } },
    },
    orderBy: { profile: { fullName: 'asc' } },
    take: 200,
  });
  const rows = users.map((u) => ({
    id: u.id,
    name: u.profile?.fullName ?? '',
    avatar: avatarFor(u.id, u.profile?.fullName, u.profile?.avatarUrl),
    batch: u.profile?.batch ? batchLabel(u.profile.batch.number) : null,
    inBatch: u.profile?.batchId === batch.id,
  }));
  return [...rows.filter((r) => r.inBatch), ...rows.filter((r) => !r.inBatch)];
}

export async function addModerator(actorId: string, batchId: string, userId: string) {
  const { batch, department } = await loadBatchInScope(actorId, batchId);
  if (batch.archivedAt) throw new ConflictError('This batch is archived. Restore it before adding moderators.');

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, role: true, status: true, reviewedAt: true, profile: { select: { fullName: true, department: true } } },
  });
  if (!user || user.role !== 'ALUMNI' || user.profile?.department !== department) throw new NotFoundError('Member not found');
  if (user.status !== 'EMAIL_VERIFIED' || !user.reviewedAt) {
    throw new ConflictError('Only approved, active members can be moderators');
  }

  try {
    await prisma.batchModerator.create({ data: { batchId, userId, assignedById: actorId } });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new ConflictError(`${user.profile.fullName} already moderates the ${batchLabel(batch.number)}`);
    }
    throw err;
  }
  const label = batchLabel(batch.number);
  await recordAudit({ actorId, action: 'MODERATOR_ADDED', targetUserId: userId, details: label, department });
  await notify(userId, 'MODERATOR_UPDATE', `You're now a moderator of the ${label}`, '/app/moderate');
  await sendModeratorEmail(user.email, user.profile.fullName, label, department, 'added');
}

export async function removeModerator(actorId: string, batchId: string, userId: string) {
  const { batch, department } = await loadBatchInScope(actorId, batchId);
  const removed = await prisma.batchModerator.deleteMany({ where: { batchId, userId } });
  if (removed.count === 0) throw new NotFoundError('This person does not moderate this batch');

  const label = batchLabel(batch.number);
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, profile: { select: { fullName: true } } } });
  await recordAudit({ actorId, action: 'MODERATOR_REMOVED', targetUserId: userId, details: label, department });
  await notify(userId, 'MODERATOR_UPDATE', `You're no longer a moderator of the ${label}`);
  if (user) await sendModeratorEmail(user.email, user.profile?.fullName ?? 'there', label, department, 'removed');
}

/**
 * Places a member in a batch (or takes them out of one). Moving someone also
 * ends their moderator role for the batch they left — they moderated it as
 * one of its members.
 */
export async function setMemberBatch(actorId: string, userId: string, batchId: string | null) {
  await loadUserInScope(actorId, userId);
  const { managedDepartment } = await getDepartmentScope(actorId);
  const profile = await prisma.alumniProfile.findUniqueOrThrow({ where: { userId }, select: { batchId: true, batch: { select: { number: true } } } });
  if (profile.batchId === batchId) return;

  let label: string | null = null;
  if (batchId) {
    const batch = await prisma.batch.findUnique({ where: { id: batchId } });
    if (!batch || batch.department !== managedDepartment) throw new ValidationError('Choose a batch of your department');
    if (batch.archivedAt) throw new ValidationError('That batch is archived');
    label = batchLabel(batch.number);
  }

  await prisma.$transaction([
    prisma.alumniProfile.update({ where: { userId }, data: { batchId } }),
    ...(profile.batchId ? [prisma.batchModerator.deleteMany({ where: { userId, batchId: profile.batchId } })] : []),
  ]);
  const was = profile.batch ? batchLabel(profile.batch.number) : 'no batch';
  await recordAudit({
    actorId,
    action: 'MEMBER_BATCH_CHANGED',
    targetUserId: userId,
    details: `${was} → ${label ?? 'no batch'}`,
    department: managedDepartment,
  });
}

/** The department's batch and moderator activity, newest first — what moderators did, and changes to batches. */
export async function listBatchActivity(actorId: string, limit = 60) {
  const { managedDepartment } = await getDepartmentScope(actorId);
  const rows = await prisma.adminAuditLog.findMany({
    where: { department: managedDepartment },
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: { actor: { select: { role: true, profile: { select: { fullName: true } } } } },
  });
  const targetIds = [...new Set(rows.map((r) => r.targetUserId).filter((id): id is string => !!id))];
  const targets = await prisma.alumniProfile.findMany({ where: { userId: { in: targetIds } }, select: { userId: true, fullName: true } });
  const nameOf = new Map(targets.map((t) => [t.userId, t.fullName]));
  return rows.map((r) => ({
    id: r.id,
    action: r.action,
    actor: r.actor?.profile?.fullName ?? 'Deleted account',
    actorIsModerator: r.actor?.role === 'ALUMNI',
    target: r.targetUserId ? (nameOf.get(r.targetUserId) ?? 'Deleted user') : null,
    details: r.details,
    at: r.createdAt,
  }));
}

/** Active batches of a department, for registration and pickers (public: numbers only, nothing about people). */
export async function listActiveBatches(universityId: string, department: string) {
  const rows = await prisma.batch.findMany({
    where: { universityId, department, archivedAt: null },
    orderBy: { number: 'desc' },
    select: { id: true, number: true, graduationYear: true },
  });
  return rows.map((b) => ({ ...b, label: batchLabel(b.number) }));
}
