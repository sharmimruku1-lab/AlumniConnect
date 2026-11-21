import { NotFoundError } from '../../platform/errors/AppError.js';
import { toSessionUser } from '../../platform/auth/sessionUser.js';
import { getAdminScope } from '../admin/adminScope.js';
import * as repo from './users.repository.js';
import type { UpdateProfileInput } from './users.schema.js';

export async function getOwnProfile(userId: string) {
  const user = await repo.findUserWithProfile(userId);
  if (!user) throw new NotFoundError('User not found');
  return { ...toSessionUser(user), profile: user.profile };
}

/**
 * No :id param on this route by design — the target is always req.user's
 * own id, taken from the verified access token. There is no ID for an
 * attacker to spoof, which closes an entire class of IDOR bugs by
 * construction rather than by remembering a check on every route.
 */
export async function updateOwnProfile(userId: string, input: UpdateProfileInput) {
  const updated = await repo.updateProfile(userId, input);
  return updated;
}

/**
 * Who may open whose profile:
 *  - any logged-in member can open the profile of any APPROVED member (or admin);
 *  - an admin can additionally open any user in their scope (a department
 *    admin: their own department; a super admin: everyone), whatever that
 *    user's status — pending and suspended included — and sees the contact
 *    details and account state a member doesn't.
 * Everything else is a 404, so existence isn't leaked.
 */
export async function getProfileForViewer(viewer: { sub: string; role: string }, targetUserId: string) {
  const target = await repo.findPublicProfileByUserId(targetUserId);
  if (!target || !target.profile) throw new NotFoundError('Profile not found');

  const targetIsAdmin = target.role === 'SUPER_ADMIN' || target.role === 'DEPT_ADMIN';
  const publiclyVisible = target.status === 'EMAIL_VERIFIED' && (targetIsAdmin || target.reviewedAt !== null);

  let adminView: { email: string; phone: string | null; studentId: string | null; state: string } | null = null;
  const viewerIsAdmin = viewer.role === 'SUPER_ADMIN' || viewer.role === 'DEPT_ADMIN';
  if (viewerIsAdmin && !targetIsAdmin) {
    const scope = await getAdminScope(viewer.sub);
    if (scope.managedDepartment === null || scope.managedDepartment === target.profile.department) {
      adminView = {
        email: target.email,
        phone: target.profile.phone,
        studentId: target.profile.studentId,
        state:
          target.status === 'SUSPENDED' ? 'suspended'
          : target.status === 'REGISTERED' ? 'unverified'
          : target.reviewedAt ? 'active' : 'pending',
      };
    }
  }

  if (!publiclyVisible && !adminView && viewer.sub !== targetUserId) {
    throw new NotFoundError('Profile not found');
  }

  const { phone: _phone, studentId: _studentId, ...publicProfile } = target.profile;
  const [career, skills] = await Promise.all([repo.listCareerEntries(targetUserId), repo.listUserSkills(targetUserId)]);
  return { userId: target.id, ...publicProfile, career, skills, adminView };
}
