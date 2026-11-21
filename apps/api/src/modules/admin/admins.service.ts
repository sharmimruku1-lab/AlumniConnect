import { randomBytes } from 'node:crypto';
import { hashPassword } from '../../platform/auth/password.js';
import { revokeAllFamilies } from '../../platform/auth/refreshTokenStore.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../platform/errors/AppError.js';
import { assertDepartmentExists } from './departments.service.js';
import { recordAudit } from './audit.js';
import { prisma } from '../../platform/prisma/client.js';

/** One-time password shown to the issuing super admin; the account must replace it on first login. */
function generateTemporaryPassword(): string {
  return randomBytes(9).toString('base64url');
}

function toAdminView(u: {
  id: string;
  email: string;
  role: string;
  status: string;
  managedDepartment: string | null;
  mustChangePassword: boolean;
  createdAt: Date;
  profile: { fullName: string } | null;
}) {
  return {
    id: u.id,
    name: u.profile?.fullName ?? '',
    email: u.email,
    role: u.role,
    department: u.managedDepartment,
    status: u.status,
    mustChangePassword: u.mustChangePassword,
    createdAt: u.createdAt,
  };
}

const ADMIN_SELECT = {
  id: true,
  email: true,
  role: true,
  status: true,
  managedDepartment: true,
  mustChangePassword: true,
  createdAt: true,
  profile: { select: { fullName: true } },
} as const;

export async function listAdmins(universityId: string) {
  const admins = await prisma.user.findMany({
    where: { universityId, role: { in: ['SUPER_ADMIN', 'DEPT_ADMIN'] } },
    select: ADMIN_SELECT,
    orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
  });
  return admins.map(toAdminView);
}

/**
 * Super admin creates a department admin with a temporary password. The
 * account starts approved and email-verified (a super admin vouching for it
 * IS the verification) but flagged mustChangePassword.
 */
export async function createDepartmentAdmin(
  actor: { sub: string; universityId: string },
  input: { name: string; email: string; department: string },
) {
  const university = await prisma.university.findUnique({ where: { id: actor.universityId } });
  if (!university) throw new NotFoundError('University not found');
  if (input.email.split('@')[1] !== university.emailDomain) {
    throw new ValidationError(`Admin email must be an @${university.emailDomain} address`);
  }
  await assertDepartmentExists(actor.universityId, input.department);
  if (await prisma.user.findUnique({ where: { email: input.email } })) {
    throw new ConflictError('An account with this email already exists');
  }

  const temporaryPassword = generateTemporaryPassword();
  const user = await prisma.user.create({
    data: {
      email: input.email,
      passwordHash: await hashPassword(temporaryPassword),
      status: 'EMAIL_VERIFIED',
      role: 'DEPT_ADMIN',
      managedDepartment: input.department,
      mustChangePassword: true,
      reviewedAt: new Date(),
      universityId: university.id,
      profile: {
        create: {
          universityId: university.id,
          fullName: input.name,
          department: input.department,
          graduationYear: new Date().getFullYear(),
        },
      },
    },
    select: ADMIN_SELECT,
  });
  await recordAudit({ actorId: actor.sub, action: 'ADMIN_CREATED', targetUserId: user.id, details: `Department admin for ${input.department}` });
  return { admin: toAdminView(user), temporaryPassword };
}

async function loadManageableAdmin(actorId: string, targetId: string) {
  if (actorId === targetId) throw new ForbiddenError('You cannot change your own admin account here');
  const target = await prisma.user.findUnique({ where: { id: targetId }, select: ADMIN_SELECT });
  if (!target) throw new NotFoundError('Admin not found');
  // Super admins are managed out-of-band (CLI), never through the UI.
  if (target.role !== 'DEPT_ADMIN') throw new ForbiddenError('Only department admins can be managed here');
  return target;
}

export async function updateDepartmentAdmin(
  actorId: string,
  targetId: string,
  input: { department?: string; status?: 'EMAIL_VERIFIED' | 'SUSPENDED' },
) {
  const current = await loadManageableAdmin(actorId, targetId);
  if (input.department) {
    const me = await prisma.user.findUniqueOrThrow({ where: { id: current.id }, select: { universityId: true } });
    await assertDepartmentExists(me.universityId, input.department);
  }
  const updated = await prisma.user.update({
    where: { id: targetId },
    data: {
      ...(input.department ? { managedDepartment: input.department } : {}),
      ...(input.status ? { status: input.status } : {}),
    },
    select: ADMIN_SELECT,
  });
  if (input.status === 'SUSPENDED') await revokeAllFamilies(targetId); // end their sessions now
  if (input.status) {
    await recordAudit({ actorId, action: input.status === 'SUSPENDED' ? 'ADMIN_SUSPENDED' : 'ADMIN_REACTIVATED', targetUserId: targetId });
  }
  return toAdminView(updated);
}

export async function resetDepartmentAdminPassword(actorId: string, targetId: string) {
  await loadManageableAdmin(actorId, targetId);
  const temporaryPassword = generateTemporaryPassword();
  await prisma.user.update({
    where: { id: targetId },
    data: { passwordHash: await hashPassword(temporaryPassword), mustChangePassword: true },
  });
  await revokeAllFamilies(targetId);
  await recordAudit({ actorId, action: 'ADMIN_PASSWORD_RESET', targetUserId: targetId });
  return { temporaryPassword };
}

/**
 * Bootstrap for the very first super admin — used by the CLI script, never
 * exposed over HTTP. Refuses to touch an existing account.
 */
export async function createSuperAdmin(input: { email: string; name: string; password: string }) {
  const university = await prisma.university.findFirst({ orderBy: { createdAt: 'asc' } });
  if (!university) throw new ValidationError('No university exists yet — run the seed first');
  if (await prisma.user.findUnique({ where: { email: input.email } })) {
    throw new ConflictError('An account with this email already exists');
  }
  return prisma.user.create({
    data: {
      email: input.email,
      passwordHash: await hashPassword(input.password),
      status: 'EMAIL_VERIFIED',
      role: 'SUPER_ADMIN',
      reviewedAt: new Date(),
      universityId: university.id,
      profile: {
        create: { universityId: university.id, fullName: input.name, department: 'Administration', graduationYear: new Date().getFullYear() },
      },
    },
    select: { id: true, email: true },
  });
}
