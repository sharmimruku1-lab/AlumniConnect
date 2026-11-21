import { prisma } from '../../platform/prisma/client.js';
import { ForbiddenError } from '../../platform/errors/AppError.js';

/**
 * The department-scope guard. This is the single most important piece of
 * the Admin module: a DEPT_ADMIN for Computer Science must never be able to
 * review or moderate Business — flagged during the architecture review as
 * the most likely place for a real security bug, since it's easy to check
 * role at the route level and forget the scope check underneath.
 *
 * SUPER_ADMIN has no scope restriction. DEPT_ADMIN's scope is
 * User.managedDepartment, looked up fresh from the DB rather than trusted
 * from the JWT (the token only carries role/universityId — see
 * platform/auth/jwt.ts) so a scope change takes effect immediately, not
 * after the next token refresh.
 */
export async function getAdminScope(adminUserId: string): Promise<{ managedDepartment: string | null }> {
  const admin = await prisma.user.findUnique({
    where: { id: adminUserId },
    select: { role: true, status: true, managedDepartment: true },
  });
  if (!admin || admin.status === 'SUSPENDED' || (admin.role !== 'SUPER_ADMIN' && admin.role !== 'DEPT_ADMIN')) {
    throw new ForbiddenError();
  }
  return { managedDepartment: admin.role === 'DEPT_ADMIN' ? admin.managedDepartment : null };
}

/** Throws if a DEPT_ADMIN's scope doesn't match the given department. SUPER_ADMIN (managedDepartment null) always passes. */
export function assertDepartmentInScope(scope: { managedDepartment: string | null }, department: string) {
  if (scope.managedDepartment !== null && scope.managedDepartment !== department) {
    throw new ForbiddenError('This department is outside your admin scope');
  }
}
