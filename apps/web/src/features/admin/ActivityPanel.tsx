import { Card, CardTitle, EmptyState, SkeletonList } from '@/components/ui';
import { useAuditLogQuery } from './adminApi';

export const LABEL: Record<string, string> = {
  USER_APPROVED: 'approved an applicant',
  USER_REJECTED: 'rejected an applicant',
  USER_SUSPENDED: 'suspended a member',
  USER_REACTIVATED: 'reactivated a member',
  ADMIN_CREATED: 'created admin',
  ADMIN_SUSPENDED: 'suspended admin',
  ADMIN_REACTIVATED: 'reactivated admin',
  ADMIN_PASSWORD_RESET: 'reset password of',
  ADMIN_MOVED: 'moved admin',
  DEPARTMENT_CREATED: 'created department',
  DEPARTMENT_RENAMED: 'renamed department',
  DEPARTMENT_DELETED: 'deleted department',
  BATCH_CREATED: 'created the',
  BATCH_UPDATED: 'changed the',
  BATCH_ARCHIVED: 'archived the',
  BATCH_RESTORED: 'restored the',
  BATCH_DELETED: 'deleted the',
  MODERATOR_ADDED: 'made a moderator:',
  MODERATOR_REMOVED: 'removed a moderator:',
  MEMBER_BATCH_CHANGED: 'moved',
  USER_FLAGGED: 'flagged an applicant:',
  REPORT_DISMISSED: 'kept a reported post by',
  POST_REMOVED: 'removed a post by',
  POST_PINNED: 'pinned a post by',
  POST_UNPINNED: 'unpinned a post by',
  COMMENT_REMOVED: 'removed a comment by',
};

/** Super admin: the most recent admin actions across the whole university. */
export function ActivityPanel() {
  const { data: entries = [], isLoading } = useAuditLogQuery();
  return (
    <Card className="p-5">
      <div className="mb-3.5">
        <CardTitle>Recent admin activity</CardTitle>
      </div>
      {isLoading ? (
        <SkeletonList count={4} />
      ) : entries.length === 0 ? (
        <EmptyState>No admin actions recorded yet.</EmptyState>
      ) : (
        entries.map((e) => (
          <div key={e.id} className="border-t border-line py-2.5 first:border-t-0 first:pt-0">
            <p className="font-sans text-[13px] font-medium text-ink">
              <b className="font-display">{e.actor}</b>{e.actorDepartment && <span className="text-muted"> ({e.actorDepartment})</span>} {LABEL[e.action] ?? e.action}
              {e.target && <> <b className="font-display">{e.target}</b></>}
              {e.details && <span className="text-muted"> — {e.details}</span>}
            </p>
            <p className="font-sans text-[11px] font-medium text-faint">{new Date(e.at).toLocaleString()}</p>
          </div>
        ))
      )}
    </Card>
  );
}
