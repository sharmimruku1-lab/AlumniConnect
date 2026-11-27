import { useConnectionRequestsQuery } from '@/features/network/networkApi';
import { useVerificationQueueQuery } from '@/features/admin/adminApi';
import { useAuthStore } from '@/stores/useAuthStore';

/**
 * Counts shown as badges in the nav: pending connection requests for members,
 * people waiting for approval for department admins. Each query only runs for
 * the role that may call it (a super admin would get 403 on the queue).
 */
export function useNavBadges(): { requests: number; approvals: number } {
  const role = useAuthStore((s) => s.user?.role);
  const hasDepartment = useAuthStore((s) => !!s.user?.managedDepartment);
  const isMember = role === 'ALUMNI' || role === 'STUDENT';
  const { data: requests } = useConnectionRequestsQuery(isMember);
  const { data: queue } = useVerificationQueueQuery(role === 'DEPT_ADMIN' && hasDepartment);
  return { requests: requests?.length ?? 0, approvals: queue?.length ?? 0 };
}
