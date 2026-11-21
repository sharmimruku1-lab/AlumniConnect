import { Prisma } from '@prisma/client';
import { ConflictError, NotFoundError, ValidationError } from '../../platform/errors/AppError.js';
import { prisma } from '../../platform/prisma/client.js';
import { recordAudit } from './audit.js';

/** Exact-name lookup; the register dropdown and admin pickers only ever offer names from this table. */
export function findDepartment(universityId: string, name: string) {
  return prisma.department.findUnique({ where: { universityId_name: { universityId, name } } });
}

export async function assertDepartmentExists(universityId: string, name: string) {
  if (!(await findDepartment(universityId, name))) {
    throw new ValidationError(`"${name}" is not a department of this university`);
  }
}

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
    prisma.user.groupBy({ by: ['managedDepartment'], where: { universityId, role: 'DEPT_ADMIN' }, _count: { _all: true } }),
  ]);
  const count = <T extends { _count: { _all: number } }>(rows: T[], key: (r: T) => string | null, name: string) =>
    rows.find((r) => key(r) === name)?._count._all ?? 0;

  return departments.map((d) => ({
    id: d.id,
    name: d.name,
    alumni: count(alumni, (r) => r.department, d.name),
    pending: count(pending, (r) => r.department, d.name),
    admins: count(admins, (r) => r.managedDepartment, d.name),
  }));
}

export async function createDepartment(actor: { sub: string; universityId: string }, name: string) {
  await ensureNameFree(actor.universityId, name);
  const dept = await prisma.department.create({ data: { universityId: actor.universityId, name } });
  await recordAudit({ actorId: actor.sub, action: 'DEPARTMENT_CREATED', details: name });
  return dept;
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

/** Only an empty department can be deleted — people must be moved (or the department renamed) first. */
export async function deleteDepartment(actor: { sub: string; universityId: string }, id: string) {
  const dept = await prisma.department.findFirst({ where: { id, universityId: actor.universityId } });
  if (!dept) throw new NotFoundError('Department not found');

  const [members, admins] = await Promise.all([
    prisma.alumniProfile.count({ where: { universityId: dept.universityId, department: dept.name } }),
    prisma.user.count({ where: { universityId: dept.universityId, managedDepartment: dept.name } }),
  ]);
  if (members + admins > 0) {
    throw new ConflictError(
      `${dept.name} still has ${members} member${members === 1 ? '' : 's'}${admins ? ` and ${admins} admin${admins === 1 ? '' : 's'}` : ''} — it can only be deleted when empty`,
    );
  }
  await prisma.department.delete({ where: { id } });
  await recordAudit({ actorId: actor.sub, action: 'DEPARTMENT_DELETED', details: dept.name });
}

/** Global activity feed for super admins. */
export async function listAuditLog(universityId: string, limit: number) {
  const rows = await prisma.adminAuditLog.findMany({
    where: { actor: { universityId } },
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: { actor: { select: { profile: { select: { fullName: true } } } } },
  });
  const targetIds = [...new Set(rows.map((r) => r.targetUserId).filter((x): x is string => !!x))];
  const targets = await prisma.alumniProfile.findMany({ where: { userId: { in: targetIds } }, select: { userId: true, fullName: true } });
  const nameOf = new Map(targets.map((t) => [t.userId, t.fullName]));
  return rows.map((r) => ({
    id: r.id,
    action: r.action,
    actor: r.actor?.profile?.fullName ?? 'Deleted admin',
    target: r.targetUserId ? (nameOf.get(r.targetUserId) ?? 'Deleted user') : null,
    details: r.details,
    at: r.createdAt,
  }));
}
