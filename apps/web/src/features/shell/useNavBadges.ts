import { useConnectionRequestsQuery } from '@/features/network/networkApi';
import { useModerationQueueQuery, useVerificationQueueQuery } from '@/features/admin/adminApi';
import { useMyModerationQuery } from '@/features/moderation/moderationApi';
import { useAuthStore } from '@/stores/useAuthStore';

/**
 * Counts shown as badges in the nav: pending connection requests for members,
 * what is waiting for a batch moderator (sign-ups + reports in their batches),
 * and for department admins the approval queue and open reports. Each query
 * only runs for the role that may call it (a super admin would get 403).
 */
export function useNavBadges(): { requests: number; approvals: number; moderation: number; reports: number; isModerator: boolean } {
  const role = useAuthStore((s) => s.user?.role);
  const hasDepartment = useAuthStore((s) => !!s.user?.managedDepartment);
  const isMember = role === 'ALUMNI' || role === 'STUDENT';
  const isDeptAdmin = role === 'DEPT_ADMIN' && hasDepartment;
  const { data: requests } = useConnectionRequestsQuery(isMember);
  const { data: queue } = useVerificationQueueQuery(isDeptAdmin);
  const { data: reports } = useModerationQueueQuery(isDeptAdmin);
  const { data: moderation } = useMyModerationQuery();
  const batches = moderation?.batches ?? [];
  return {
    requests: requests?.length ?? 0,
    approvals: queue?.length ?? 0,
    reports: reports?.length ?? 0,
    moderation: batches.reduce((n, b) => n + b.pendingCount + b.openReports, 0),
    isModerator: batches.length > 0,
  };
}
