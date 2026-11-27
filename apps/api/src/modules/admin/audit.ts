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
  | 'DEPARTMENT_DELETED';

/** Unlike notifications, an audit write is NOT best-effort: if it fails, the action fails. */
export function recordAudit(entry: { actorId: string; action: AuditAction; targetUserId?: string; details?: string }) {
  return prisma.adminAuditLog.create({ data: entry });
}
