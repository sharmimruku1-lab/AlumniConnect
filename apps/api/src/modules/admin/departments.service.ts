import { Prisma } from '@prisma/client';
import { revokeAllFamilies } from '../../platform/auth/refreshTokenStore.js';
import { ConflictError, NotFoundError } from '../../platform/errors/AppError.js';
import { prisma } from '../../platform/prisma/client.js';
import { departmentAdminData, inviteAdmin, loadAssignableAdmin, notifyAdminAssigned, prepareNewAdmin } from './admins.service.js';
import { MEMBER_WORK_ACTIONS, recordAudit } from './audit.js';

async function ensureNameFree(universityId: string, name: string, exceptId?: string) {
  const clash = await prisma.department.findFirst({
    where: { universityId, name: { equals: name, mode: 'insensitive' }, ...(exceptId ? { id: { not: exceptId } } : {}) },
  });
  if (clash) throw new ConflictError(`A department named "${clash.name}" already exists`);
}

export async function listDepartments(universityId: string) {
  const [departments, alumni, pending, admins] = await Promise.all([
    prisma.department.findMany({ where: { universityId }, orderBy: { name: 'asc' } }),
    prisma.alumniProfile.groupBy({ by: ['department'], where: { universityId, user: { role: 'ALUMNI' } }, _count: { _all: true } }),
    prisma.alumniProfile.groupBy({
      by: ['department'],
      where: { universityId, user: { role: 'ALUMNI', status: 'EMAIL_VERIFIED', reviewedAt: null } },
      _count: { _all: true },
    }),
    prisma.user.groupBy({ by: ['managedDepartment', 'status'], where: { universityId, role: 'DEPT_ADMIN' }, _count: { _all: true } }),
  ]);
  const alumniBy = new Map(alumni.map((r) => [r.department, r._count._all]));
  const pendingBy = new Map(pending.map((r) => [r.department, r._count._all]));

  return departments.map((d) => {
    const rows = admins.filter((a) => a.managedDepartment === d.name);
    const activeAdmins = rows.filter((a) => a.status === 'EMAIL_VERIFIED').reduce((n, a) => n + a._count._all, 0);
    return {
      id: d.id,
      name: d.name,
      alumni: alumniBy.get(d.name) ?? 0,
      pending: pendingBy.get(d.name) ?? 0,
      admins: rows.reduce((n, a) => n + a._count._all, 0),
      activeAdmins,
      needsAdmin: activeAdmins === 0, // nobody can approve this department's applicants
    };
  });
}

/**
 * A department can't exist without an admin, so creating one takes its first
 * admin too, in one transaction:
 *  - `adminId`: an EXISTING department admin is assigned (the usual path — no
 *    email to retype). They're emailed that they now manage it.
 *  - `admin: {name, email}`: a brand-new admin is invited (emailed a
 *    set-password link). Kept for API clients; the UI invites admins from the
 *    Administrators screen first.
 */
export async function createDepartment(
  actor: { sub: string; universityId: string },
  input: { name: string; adminId?: string; admin?: { name: string; email: string } },
) {
  await ensureNameFree(actor.universityId, input.name);

  if (input.adminId) {
    const existing = await loadAssignableAdmin(actor.universityId, input.adminId, input.name);
    const department = await prisma.$transaction(async (tx) => {
      const created = await tx.department.create({ data: { universityId: actor.universityId, name: input.name } });
      await tx.user.update({ where: { id: existing.id }, data: { managedDepartment: input.name } });
      return created;
    });
    await recordAudit({ actorId: actor.sub, action: 'DEPARTMENT_CREATED', details: input.name });
    await recordAudit({
      actorId: actor.sub,
      action: 'ADMIN_MOVED',
      targetUserId: existing.id,
      details: `${existing.managedDepartment ?? 'unassigned'} → ${input.name}`,
    });
    await notifyAdminAssigned(existing, input.name);
    return { department, admin: { id: existing.id, email: existing.email }, invited: false as const };
  }

  const newAdmin = input.admin!;
  const prepared = await prepareNewAdmin(actor, newAdmin.email);

  const { department, adminUser } = await prisma.$transaction(async (tx) => {
    const department = await tx.department.create({ data: { universityId: actor.universityId, name: input.name } });
    const adminUser = await tx.user.create({
      data: departmentAdminData(prepared, { name: newAdmin.name, email: newAdmin.email, department: input.name }),
      select: { id: true, email: true },
    });
    return { department, adminUser };
  });

  await recordAudit({ actorId: actor.sub, action: 'DEPARTMENT_CREATED', details: input.name });
  await recordAudit({ actorId: actor.sub, action: 'ADMIN_CREATED', targetUserId: adminUser.id, details: `Department admin for ${input.name}` });
  const invite = await inviteAdmin({ id: adminUser.id, email: adminUser.email, name: newAdmin.name, department: input.name }, false);
  return { department, admin: { id: adminUser.id, email: adminUser.email }, ...invite };
}

/**
 * Profiles, admin scopes and department communities reference a department
 * by NAME, so a rename rewrites all of them atomically — alumni stay in the
 * same community (with its posts) and department admins keep their scope.
 */
export async function renameDepartment(actor: { sub: string; universityId: string }, id: string, name: string) {
  const dept = await prisma.department.findFirst({ where: { id, universityId: actor.universityId } });
  if (!dept) throw new NotFoundError('Department not found');
  if (dept.name === name) return dept;
  await ensureNameFree(actor.universityId, name, id);

  try {
    const updated = await prisma.$transaction(async (tx) => {
      await tx.alumniProfile.updateMany({ where: { universityId: dept.universityId, department: dept.name }, data: { department: name } });
      await tx.user.updateMany({ where: { universityId: dept.universityId, managedDepartment: dept.name }, data: { managedDepartment: name } });
      await tx.community.updateMany({
        where: { universityId: dept.universityId, kind: 'DEPARTMENT', department: dept.name },
        data: { department: name, key: `DEPT:${name}` },
      });
      // Batch feeds are keyed by batch id, so only their department label changes.
      await tx.community.updateMany({ where: { universityId: dept.universityId, kind: 'BATCH', department: dept.name }, data: { department: name } });
      await tx.batch.updateMany({ where: { universityId: dept.universityId, department: dept.name }, data: { department: name } });
      await tx.adminAuditLog.updateMany({ where: { department: dept.name, actor: { universityId: dept.universityId } }, data: { department: name } });
      return tx.department.update({ where: { id }, data: { name } });
    });
    await recordAudit({ actorId: actor.sub, action: 'DEPARTMENT_RENAMED', details: `${dept.name} → ${name}` });
    return updated;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new ConflictError('That name collides with an existing department community');
    }
    throw err;
  }
}

/**
 * A department with members can't be deleted. Its admins are not blocked by
 * the "keep one admin" rule here — the department itself is going away — so
 * they are unassigned and suspended, and their sessions ended.
 */
export async function deleteDepartment(actor: { sub: string; universityId: string }, id: string) {
  const dept = await prisma.department.findFirst({ where: { id, universityId: actor.universityId } });
  if (!dept) throw new NotFoundError('Department not found');

  const members = await prisma.alumniProfile.count({
    where: { universityId: dept.universityId, department: dept.name, user: { role: 'ALUMNI' } },
  });
  if (members > 0) {
    throw new ConflictError(`${dept.name} still has ${members} member${members === 1 ? '' : 's'} — it can only be deleted when it has none`);
  }

  const admins = await prisma.user.findMany({
    where: { universityId: dept.universityId, role: 'DEPT_ADMIN', managedDepartment: dept.name },
    select: { id: true },
  });
  await prisma.$transaction([
    prisma.user.updateMany({
      where: { id: { in: admins.map((a) => a.id) } },
      data: { managedDepartment: null, status: 'SUSPENDED' },
    }),
    // It has no members, so its batches are empty: remove them (and their feeds) with it.
    prisma.batch.deleteMany({ where: { universityId: dept.universityId, department: dept.name } }),
    prisma.department.delete({ where: { id } }),
  ]);
  await Promise.all(admins.map((a) => revokeAllFamilies(a.id)));
  await recordAudit({
    actorId: actor.sub,
    action: 'DEPARTMENT_DELETED',
    details: `${dept.name}${admins.length ? ` (${admins.length} admin${admins.length === 1 ? '' : 's'} unassigned and suspended)` : ''}`,
  });
}


/**
 * The super admin's activity feed. User-related actions are department
 * admins' business, so for those only the action and who did it are shown —
 * never the member's name or the suspension reason.
 */
export async function listAuditLog(universityId: string, limit: number) {
  const rows = await prisma.adminAuditLog.findMany({
    // Admin actions only: what batch moderators (members) do is their department admin's business.
    where: { actor: { universityId, role: { in: ['SUPER_ADMIN', 'DEPT_ADMIN'] } } },
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: { actor: { select: { profile: { select: { fullName: true, department: true } }, managedDepartment: true } } },
  });
  const adminTargetIds = [...new Set(rows.filter((r) => !MEMBER_WORK_ACTIONS.has(r.action) && r.targetUserId).map((r) => r.targetUserId as string))];
  const targets = await prisma.alumniProfile.findMany({ where: { userId: { in: adminTargetIds } }, select: { userId: true, fullName: true } });
  const nameOf = new Map(targets.map((t) => [t.userId, t.fullName]));

  return rows.map((r) => {
    const userWork = MEMBER_WORK_ACTIONS.has(r.action);
    return {
      id: r.id,
      action: r.action,
      actor: r.actor?.profile?.fullName ?? 'Deleted admin',
      actorDepartment: r.actor?.managedDepartment ?? null,
      target: userWork ? null : r.targetUserId ? (nameOf.get(r.targetUserId) ?? 'Deleted user') : null,
      details: userWork ? null : r.details,
      at: r.createdAt,
    };
  });
}
