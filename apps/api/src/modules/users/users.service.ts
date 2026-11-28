import { ForbiddenError, NotFoundError, ValidationError } from '../../platform/errors/AppError.js';
import { batchLabel } from '../../platform/batchLabel.js';
import { prisma } from '../../platform/prisma/client.js';
import { toSessionUser } from '../../platform/auth/sessionUser.js';
import { getAdminScope } from '../admin/adminScope.js';
import * as repo from './users.repository.js';
import type { UpdateProfileInput } from './users.schema.js';

export async function getOwnProfile(userId: string) {
  const user = await repo.findUserWithProfile(userId);
  if (!user) throw new NotFoundError('User not found');
  const [stats, moderates] = await Promise.all([repo.profileStats(userId), repo.moderatedBatchNumbers(userId)]);
  return {
    ...toSessionUser(user),
    profile: user.profile ? withBatchLabel(user.profile) : null,
    stats,
    moderates: moderates.map(batchLabel),
  };
}

function withBatchLabel<T extends { batch: { number: number } | null }>(profile: T) {
  const { batch, ...rest } = profile;
  return { ...rest, batch: batch ? batchLabel(batch.number) : null };
}

/**
 * No :id param on this route by design — the target is always req.user's
 * own id, taken from the verified access token. There is no ID for an
 * attacker to spoof, which closes an entire class of IDOR bugs by
 * construction rather than by remembering a check on every route.
 */
export async function updateOwnProfile(userId: string, input: UpdateProfileInput) {
  if (input.batchId !== undefined) await assertCanChooseBatch(userId, input.batchId);
  const updated = await repo.updateProfile(userId, input);
  return withBatchLabel(updated);
}

/**
 * A member picks their batch once, while they have none (new sign-ups who
 * skipped it, and people from before batches existed). After that the batch
 * decides their batch feed and who moderates them, so only their department
 * admin can move them.
 */
async function assertCanChooseBatch(userId: string, batchId: string) {
  const profile = await prisma.alumniProfile.findUnique({ where: { userId }, select: { batchId: true, department: true } });
  if (!profile) throw new NotFoundError('Profile not found');
  if (profile.batchId === batchId) return;
  if (profile.batchId) throw new ForbiddenError('Your batch is already set. Ask your department admin to change it.');
  const batch = await prisma.batch.findUnique({ where: { id: batchId } });
  if (!batch || batch.department !== profile.department || batch.archivedAt) {
    throw new ValidationError('Choose one of your department\'s batches');
  }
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

  const { phone: _phone, studentId: _studentId, ...publicProfile } = withBatchLabel(target.profile);
  const [career, skills, stats, moderates] = await Promise.all([
    repo.listCareerEntries(targetUserId),
    repo.listUserSkills(targetUserId),
    repo.profileStats(targetUserId),
    repo.moderatedBatchNumbers(targetUserId),
  ]);
  return { userId: target.id, ...publicProfile, career, skills, stats, moderates: moderates.map(batchLabel), adminView };
}
