import { ForbiddenError, NotFoundError } from '../../platform/errors/AppError.js';
import { toSessionUser } from '../../platform/auth/sessionUser.js';
import { getAdminScope } from '../admin/adminScope.js';
import * as repo from './users.repository.js';
import type { UpdateProfileInput } from './users.schema.js';

export async function getOwnProfile(userId: string) {
  const user = await repo.findUserWithProfile(userId);
  if (!user) throw new NotFoundError('User not found');
  return { ...toSessionUser(user), profile: user.profile, stats: await repo.profileStats(userId) };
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
 *  - a member can open the profile of any APPROVED member (admins are not
 *    part of the member directory);
 *  - a department admin can open any member of THEIR OWN department, whatever
 *    that member's status (pending and suspended included), and additionally
 *    sees contact details and account state;
 *  - a super admin cannot open member profiles at all — user-related work
 *    belongs to department admins.
 * Anything else is a 404, so existence isn't leaked.
 */
export async function getProfileForViewer(viewer: { sub: string; role: string }, targetUserId: string) {
  const target = await repo.findPublicProfileByUserId(targetUserId);
  if (!target || !target.profile) throw new NotFoundError('Profile not found');

  const targetIsAdmin = target.role === 'SUPER_ADMIN' || target.role === 'DEPT_ADMIN';
  if (targetIsAdmin) throw new NotFoundError('Profile not found');

  let adminView: { email: string; phone: string | null; studentId: string | null; state: string } | null = null;

  if (viewer.role === 'SUPER_ADMIN') {
    throw new ForbiddenError('Member profiles are handled by department admins');
  } else if (viewer.role === 'DEPT_ADMIN') {
    const scope = await getAdminScope(viewer.sub);
    if (scope.managedDepartment !== target.profile.department) throw new NotFoundError('Profile not found');
    adminView = {
      email: target.email,
      phone: target.profile.phone,
      studentId: target.profile.studentId,
      state:
        target.status === 'SUSPENDED' ? 'suspended'
        : target.status === 'REGISTERED' ? 'unverified'
        : target.reviewedAt ? 'active' : 'pending',
    };
  } else {
    const publiclyVisible = target.status === 'EMAIL_VERIFIED' && target.reviewedAt !== null;
    if (!publiclyVisible && viewer.sub !== targetUserId) throw new NotFoundError('Profile not found');
  }

  const { phone: _phone, studentId: _studentId, ...publicProfile } = target.profile;
  const [career, skills, stats] = await Promise.all([
    repo.listCareerEntries(targetUserId),
    repo.listUserSkills(targetUserId),
    repo.profileStats(targetUserId),
  ]);
  return { userId: target.id, ...publicProfile, career, skills, stats, adminView };
}
