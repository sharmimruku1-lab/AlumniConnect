import { avatarFor } from '../../platform/avatar.js';
import { NotFoundError } from '../../platform/errors/AppError.js';
import { sendAccountDecisionEmail } from '../../platform/mailer/index.js';
import { assertDepartmentInScope, getDepartmentScope } from './adminScope.js';
import { recordAudit } from './audit.js';
import * as repo from './verification.repository.js';

function toView(user: NonNullable<Awaited<ReturnType<typeof repo.findUserForReview>>>) {
  return {
    id: user.id,
    name: user.profile?.fullName ?? '',
    department: user.profile?.department ?? '',
    studentId: user.profile?.studentId ?? '',
    gradYear: user.profile ? String(user.profile.graduationYear) : '',
    avatar: avatarFor(user.id, user.profile?.fullName, user.profile?.avatarUrl),
  };
}

export async function listQueue(adminUserId: string) {
  const scope = await getDepartmentScope(adminUserId);
  const users = await repo.listPendingReview(scope.managedDepartment);
  return users.map(toView);
}

async function loadAndAuthorize(adminUserId: string, targetUserId: string) {
  const scope = await getDepartmentScope(adminUserId);
  const target = await repo.findUserForReview(targetUserId);
  if (!target || !target.profile) throw new NotFoundError('User not found');
  assertDepartmentInScope(scope, target.profile.department);
  return target;
}

export async function approve(adminUserId: string, targetUserId: string) {
  const target = await loadAndAuthorize(adminUserId, targetUserId);
  const wasPending = target.reviewedAt === null;
  await repo.markReviewed(targetUserId, adminUserId);
  await recordAudit({ actorId: adminUserId, action: 'USER_APPROVED', targetUserId });
  if (wasPending) await sendAccountDecisionEmail(target.email, target.profile?.fullName ?? 'there', 'approved');
}

export async function reject(adminUserId: string, targetUserId: string) {
  const target = await loadAndAuthorize(adminUserId, targetUserId);
  const wasPending = target.reviewedAt === null;
  await repo.suspendAndMarkReviewed(targetUserId, adminUserId);
  await recordAudit({ actorId: adminUserId, action: 'USER_REJECTED', targetUserId });
  await sendAccountDecisionEmail(target.email, target.profile?.fullName ?? 'there', wasPending ? 'declined' : 'suspended');
}
