import { prisma } from '../../platform/prisma/client.js';

export type AuditAction =
  | 'USER_APPROVED'
  | 'USER_REJECTED'
  | 'USER_SUSPENDED'
  | 'USER_REACTIVATED'
  | 'ADMIN_CREATED'
  | 'ADMIN_SUSPENDED'
  | 'ADMIN_REACTIVATED'
  | 'ADMIN_PASSWORD_RESET'
  | 'ADMIN_MOVED'
  | 'DEPARTMENT_CREATED'
  | 'DEPARTMENT_RENAMED'
  | 'DEPARTMENT_DELETED'
  // Batches and their moderators (department admin)
  | 'BATCH_CREATED'
  | 'BATCH_UPDATED'
  | 'BATCH_ARCHIVED'
  | 'BATCH_RESTORED'
  | 'BATCH_DELETED'
  | 'MODERATOR_ADDED'
  | 'MODERATOR_REMOVED'
  | 'MEMBER_BATCH_CHANGED'
  // What batch moderators do
  | 'USER_FLAGGED'
  | 'REPORT_DISMISSED'
  | 'POST_REMOVED'
  | 'POST_PINNED'
  | 'POST_UNPINNED'
  | 'COMMENT_REMOVED';

/** Actions that concern members: the super admin's activity feed never shows who they were about or why. */
export const MEMBER_WORK_ACTIONS: ReadonlySet<string> = new Set<AuditAction>([
  'USER_APPROVED',
  'USER_REJECTED',
  'USER_SUSPENDED',
  'USER_REACTIVATED',
  'MODERATOR_ADDED',
  'MODERATOR_REMOVED',
  'MEMBER_BATCH_CHANGED',
  'USER_FLAGGED',
  'REPORT_DISMISSED',
  'POST_REMOVED',
  'POST_PINNED',
  'POST_UNPINNED',
  'COMMENT_REMOVED',
]);

/** Unlike notifications, an audit write is NOT best-effort: if it fails, the action fails. */
export function recordAudit(entry: { actorId: string; action: AuditAction; targetUserId?: string; details?: string; department?: string }) {
  return prisma.adminAuditLog.create({ data: entry });
}
