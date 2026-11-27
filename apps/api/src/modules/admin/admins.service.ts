import { randomBytes } from 'node:crypto';
import { env } from '../../platform/config/env.js';
import { hashPassword } from '../../platform/auth/password.js';
import { sendAdminAssignedEmail, sendAdminInviteEmail } from '../../platform/mailer/index.js';
import { issuePasswordToken } from '../auth/auth.service.js';
import { revokeAllFamilies } from '../../platform/auth/refreshTokenStore.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../platform/errors/AppError.js';
import { prisma } from '../../platform/prisma/client.js';
import { assertDepartmentExists } from './departmentLookup.js';
import { recordAudit } from './audit.js';

/** An unguessable password nobody knows: the new admin sets their own through the emailed link. */
function unusablePassword(): string {
  return randomBytes(24).toString('base64url');
}

const INVITE_TTL_HOURS = 7 * 24;

/** In dev with the console mailer there is no inbox, so the link is also returned to the super admin's screen. Never with real email. */
export function devInviteLink(token: string): string | undefined {
  if (env.EMAIL_PROVIDER !== 'console' || process.env.NODE_ENV === 'production') return undefined;
  return `${env.APP_URL}/reset-password?token=${encodeURIComponent(token)}&invite=1`;
}

/** Emails a (new or re-issued) set-password link to an admin and returns the dev-only link, if any. */
export async function inviteAdmin(admin: { id: string; email: string; name: string; department: string | null }, reissued: boolean) {
  const token = await issuePasswordToken(admin.id, INVITE_TTL_HOURS);
  await sendAdminInviteEmail(admin.email, admin.name, admin.department, token, reissued);
  return { invited: true as const, devInviteLink: devInviteLink(token) };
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

type AdminRow = {
  id: string;
  email: string;
  role: string;
  status: string;
  managedDepartment: string | null;
  mustChangePassword: boolean;
  createdAt: Date;
  profile: { fullName: string } | null;
};

function toAdminView(u: AdminRow) {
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

export async function listAdmins(universityId: string) {
  const admins = await prisma.user.findMany({
    where: { universityId, role: { in: ['SUPER_ADMIN', 'DEPT_ADMIN'] } },
    select: ADMIN_SELECT,
    orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
  });
  return admins.map(toAdminView);
}

/**
 * Validates a would-be admin (email on the university domain, not already
 * taken). Admins are always brand-new accounts — an existing member is never
 * promoted — which keeps admin and member accounts cleanly apart.
 */
export async function prepareNewAdmin(actor: { universityId: string }, email: string) {
  const university = await prisma.university.findUnique({ where: { id: actor.universityId } });
  if (!university) throw new NotFoundError('University not found');
  if (email.split('@')[1] !== university.emailDomain) {
    throw new ValidationError(`Admin email must be an @${university.emailDomain} address`);
  }
  if (await prisma.user.findUnique({ where: { email } })) {
    throw new ConflictError('An account with this email already exists');
  }
  return { university, passwordHash: await hashPassword(unusablePassword()) };
}

/** The user row for a department admin: approved and email-verified by definition (a super admin vouched). `mustChangePassword` stays true until they set their password through the invite link. */
export function departmentAdminData(
  prepared: { university: { id: string }; passwordHash: string },
  input: { name: string; email: string; department: string | null },
) {
  return {
    email: input.email,
    passwordHash: prepared.passwordHash,
    status: 'EMAIL_VERIFIED' as const,
    role: 'DEPT_ADMIN' as const,
    managedDepartment: input.department,
    mustChangePassword: true,
    reviewedAt: new Date(),
    universityId: prepared.university.id,
    profile: {
      create: {
        universityId: prepared.university.id,
        fullName: input.name,
        // Admin profiles aren't part of any member directory; an unassigned admin just reads "Administration".
        department: input.department ?? 'Administration',
        graduationYear: new Date().getFullYear(),
      },
    },
  };
}

/**
 * Invites a new department admin. The department is optional: admins can be
 * added to the pool first ("not assigned yet") and assigned to a department
 * later — from the department's own screen, with no email to retype.
 */
export async function createDepartmentAdmin(
  actor: { sub: string; universityId: string },
  input: { name: string; email: string; department?: string | null },
) {
  const department = input.department ?? null;
  if (department) await assertDepartmentExists(actor.universityId, department);
  const prepared = await prepareNewAdmin(actor, input.email);
  const user = await prisma.user.create({ data: departmentAdminData(prepared, { ...input, department }), select: ADMIN_SELECT });
  await recordAudit({
    actorId: actor.sub,
    action: 'ADMIN_CREATED',
    targetUserId: user.id,
    details: department ? `Department admin for ${department}` : 'Department admin (not assigned yet)',
  });
  const invite = await inviteAdmin({ id: user.id, email: user.email, name: input.name, department }, false);
  return { admin: toAdminView(user), ...invite };
}

/**
 * Checks that an existing admin may be assigned to `targetDepartment` and
 * returns them. Only active department admins qualify (a suspended one must be
 * reactivated first), and moving one must not leave their current department
 * without an active admin.
 */
export async function loadAssignableAdmin(universityId: string, adminId: string, targetDepartment: string) {
  const admin = await prisma.user.findFirst({ where: { id: adminId, universityId }, select: ADMIN_SELECT });
  if (!admin || admin.role !== 'DEPT_ADMIN') throw new NotFoundError('Admin not found');
  const name = admin.profile?.fullName || admin.email;
  if (admin.status !== 'EMAIL_VERIFIED') {
    throw new ConflictError(`${name} is suspended. Reactivate them from Administrators first.`);
  }
  if (admin.managedDepartment === targetDepartment) {
    throw new ConflictError(`${name} already manages ${targetDepartment}`);
  }
  if (admin.managedDepartment && (await countActiveAdmins(admin.managedDepartment, admin.id)) === 0) {
    throw new ConflictError(
      `${name} is the only active admin of ${admin.managedDepartment}, so they can't be moved. Add another admin to ${admin.managedDepartment} first.`,
    );
  }
  return admin;
}

/** Tells an admin which department they now manage (fire-and-forget like every email). */
export async function notifyAdminAssigned(admin: { email: string; profile: { fullName: string } | null; mustChangePassword: boolean }, department: string) {
  await sendAdminAssignedEmail(admin.email, admin.profile?.fullName ?? 'there', department, admin.mustChangePassword);
}

async function loadManageableAdmin(actorId: string, targetId: string) {
  if (actorId === targetId) throw new ForbiddenError('You cannot change your own admin account here');
  const target = await prisma.user.findUnique({ where: { id: targetId }, select: ADMIN_SELECT });
  if (!target) throw new NotFoundError('Admin not found');
  // Super admins are managed out-of-band (CLI), never through the UI.
  if (target.role !== 'DEPT_ADMIN') throw new ForbiddenError('Only department admins can be managed here');
  return target;
}

/** Active (not suspended) admins of a department, optionally excluding one. */
export function countActiveAdmins(department: string, exceptId?: string) {
  return prisma.user.count({
    where: {
      role: 'DEPT_ADMIN',
      managedDepartment: department,
      status: 'EMAIL_VERIFIED',
      ...(exceptId ? { id: { not: exceptId } } : {}),
    },
  });
}

export async function updateDepartmentAdmin(
  actorId: string,
  targetId: string,
  input: { department?: string; status?: 'EMAIL_VERIFIED' | 'SUSPENDED' },
) {
  const current = await loadManageableAdmin(actorId, targetId);
  const me = await prisma.user.findUniqueOrThrow({ where: { id: current.id }, select: { universityId: true } });
  if (input.department) await assertDepartmentExists(me.universityId, input.department);

  const isActive = current.status === 'EMAIL_VERIFIED';
  const suspending = input.status === 'SUSPENDED' && isActive;
  const moving = !!input.department && input.department !== current.managedDepartment;

  // A department must always keep at least one other active admin.
  if (isActive && current.managedDepartment && (suspending || moving)) {
    if ((await countActiveAdmins(current.managedDepartment, current.id)) === 0) {
      throw new ConflictError(
        `${current.managedDepartment} needs at least one other active admin before this admin can be ${suspending ? 'suspended' : 'moved'}. Add another admin first.`,
      );
    }
  }
  // An unassigned admin (their department was deleted) must be given one to come back.
  if (input.status === 'EMAIL_VERIFIED' && current.status === 'SUSPENDED' && !current.managedDepartment && !input.department) {
    throw new ValidationError('Choose a department for this admin');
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
  if (moving) {
    await recordAudit({ actorId, action: 'ADMIN_MOVED', targetUserId: targetId, details: `${current.managedDepartment ?? 'unassigned'} → ${input.department}` });
    if (updated.status === 'EMAIL_VERIFIED') await notifyAdminAssigned(updated, input.department!);
  }
  return toAdminView(updated);
}

/** Locks the admin's current password, ends their sessions, and emails a fresh set-password link. Also serves as "resend invite". */
export async function resetDepartmentAdminPassword(actorId: string, targetId: string) {
  const target = await loadManageableAdmin(actorId, targetId);
  await prisma.user.update({
    where: { id: targetId },
    data: { passwordHash: await hashPassword(unusablePassword()), mustChangePassword: true },
  });
  await revokeAllFamilies(targetId);
  await recordAudit({ actorId, action: 'ADMIN_PASSWORD_RESET', targetUserId: targetId });
  return inviteAdmin({ id: target.id, email: target.email, name: target.profile?.fullName ?? 'there', department: target.managedDepartment }, true);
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
