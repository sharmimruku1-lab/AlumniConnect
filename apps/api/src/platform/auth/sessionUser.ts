interface UserLike {
  id: string;
  email: string;
  role: string;
  status: string;
  reviewedAt: Date | null;
  mustChangePassword: boolean;
  managedDepartment: string | null;
}

/**
 * What the client is told about the logged-in user. `approved` is the
 * verification gate: admins are always approved; an ALUMNI/STUDENT account is
 * approved only once an admin has reviewed it (User.reviewedAt). Until then
 * the approval gate middleware limits them to /me and /public.
 */
export function toSessionUser(user: UserLike) {
  const isAdmin = user.role === 'SUPER_ADMIN' || user.role === 'DEPT_ADMIN';
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    status: user.status,
    approved: isAdmin || user.reviewedAt !== null,
    mustChangePassword: user.mustChangePassword,
    managedDepartment: user.role === 'DEPT_ADMIN' ? user.managedDepartment : null,
  };
}
