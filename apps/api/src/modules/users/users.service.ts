import { NotFoundError } from '../../platform/errors/AppError.js';
import { toSessionUser } from '../../platform/auth/sessionUser.js';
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

export async function getPublicProfile(targetUserId: string) {
  const target = await repo.findPublicProfileByUserId(targetUserId);
  // Only EMAIL_VERIFIED profiles are visible in the directory — an
  // unverified user's profile isn't published yet. See architecture §8.2's
  // "access before verification" rule (simplified: this pass has only the
  // 2-state workflow, so EMAIL_VERIFIED is the bar rather than the full
  // Dept-Admin-reviewed VERIFIED state).
  if (!target || target.status !== 'EMAIL_VERIFIED' || target.reviewedAt === null || !target.profile) {
    throw new NotFoundError('Alumni profile not found');
  }
  return target.profile;
}
