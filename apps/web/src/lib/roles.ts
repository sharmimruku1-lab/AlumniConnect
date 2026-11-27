export type Role = 'SUPER_ADMIN' | 'DEPT_ADMIN' | 'ALUMNI' | 'STUDENT';

/** Admin accounts are admin-only: they get the dashboard and account settings, not the member app. */
export function isAdminRole(role: string | undefined | null): boolean {
  return role === 'SUPER_ADMIN' || role === 'DEPT_ADMIN';
}
