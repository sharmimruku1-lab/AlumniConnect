import { prisma } from '../../platform/prisma/client.js';
import { ForbiddenError } from '../../platform/errors/AppError.js';

/**
 * Who may do what, in one place:
 *  - SUPER_ADMIN runs the university's structure (departments, department
 *    admins) and sees counts. They do NOT touch users: approving, listing,
 *    suspending and reading member profiles belong to department admins.
 *  - DEPT_ADMIN does all user-related work, for ONE department only.
 *
 * The scope is looked up fresh from the DB on every call, never trusted from
 * the JWT, so a change (a suspension, a department move) applies immediately.
 */
export async function getAdminScope(adminUserId: string): Promise<{ managedDepartment: string | null }> {
  const admin = await prisma.user.findUnique({
    where: { id: adminUserId },
    select: { role: true, status: true, managedDepartment: true },
  });
  if (!admin || admin.status === 'SUSPENDED' || (admin.role !== 'SUPER_ADMIN' && admin.role !== 'DEPT_ADMIN')) {
    throw new ForbiddenError();
  }
  if (admin.role === 'DEPT_ADMIN' && !admin.managedDepartment) {
    throw new ForbiddenError('Your account is not assigned to a department');
  }
  return { managedDepartment: admin.role === 'DEPT_ADMIN' ? admin.managedDepartment : null };
}

/** For user-related work: only a department admin, always pinned to their own department. */
export async function getDepartmentScope(adminUserId: string): Promise<{ managedDepartment: string }> {
  const scope = await getAdminScope(adminUserId);
  if (scope.managedDepartment === null) {
    throw new ForbiddenError('User management belongs to department admins');
  }
  return { managedDepartment: scope.managedDepartment };
}

/** Throws unless the department matches the admin's own. */
export function assertDepartmentInScope(scope: { managedDepartment: string | null }, department: string) {
  if (scope.managedDepartment !== null && scope.managedDepartment !== department) {
    throw new ForbiddenError('This department is outside your admin scope');
  }
}
