import { ForbiddenError } from '../../platform/errors/AppError.js';
import { prisma } from '../../platform/prisma/client.js';

export interface ModeratorScope {
  userId: string;
  department: string;
  /** Batches this person moderates right now (never archived ones). */
  batchIds: string[];
}

/**
 * The batches a member moderates, looked up fresh from the DB on every call
 * (never trusted from the token), so removing a moderator — or suspending
 * them — takes effect on their very next request.
 *
 * Only an active, approved member can moderate, and only batches of their own
 * department. Returns an empty list for everyone else; callers that need
 * moderator powers use requireModeratorScope.
 */
export async function getModeratorScope(userId: string): Promise<ModeratorScope> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      status: true,
      reviewedAt: true,
      profile: { select: { department: true } },
      moderatedBatches: { select: { batchId: true, batch: { select: { department: true, archivedAt: true } } } },
    },
  });
  const department = user?.profile?.department ?? '';
  if (!user || user.role !== 'ALUMNI' || user.status !== 'EMAIL_VERIFIED' || !user.reviewedAt) {
    return { userId, department, batchIds: [] };
  }
  const batchIds = user.moderatedBatches
    .filter((m) => m.batch.department === department && !m.batch.archivedAt)
    .map((m) => m.batchId);
  return { userId, department, batchIds };
}

export async function requireModeratorScope(userId: string): Promise<ModeratorScope> {
  const scope = await getModeratorScope(userId);
  if (scope.batchIds.length === 0) throw new ForbiddenError('You are not a batch moderator');
  return scope;
}

/** Throws unless the batch is one this moderator looks after. */
export function assertBatchInScope(scope: ModeratorScope, batchId: string | null | undefined) {
  if (!batchId || !scope.batchIds.includes(batchId)) {
    throw new ForbiddenError('This batch is outside what you moderate');
  }
}
