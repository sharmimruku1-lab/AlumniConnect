import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/apiClient';
import { useAuthStore } from '@/stores/useAuthStore';

/** Shapes mirror apps/api/src/modules/batches/moderator.service.ts. */
export interface ModeratedBatch {
  id: string;
  number: number;
  label: string;
  graduationYear: number | null;
  memberCount: number;
  pendingCount: number;
  openReports: number;
}

export interface ModApproval {
  id: string;
  name: string;
  avatar: string;
  studentId: string;
  gradYear: string;
  batchId: string | null;
  batch: string;
  signedUpAt: string;
  flag: { by: string; note: string | null; at: string } | null;
}

export interface ModReport {
  id: string;
  reason: string;
  reportedBy: string;
  at: string;
  batch: string;
  /** batch = posted in the batch feed; department = classmate's department-feed post */
  feed: 'batch' | 'department';
  /** Moderators can always remove a post they are reviewing. */
  canRemove: boolean;
  post: { id: string; text: string; createdAt: string; author: { id: string; name: string; avatar: string } };
}

export interface ModMember {
  id: string;
  name: string;
  avatar: string;
  title: string;
  gradYear: string;
  isModerator: boolean;
}

const KEY = ['moderation'] as const;

/** The batches the signed-in member moderates (empty for most members). Only asked for by approved members. */
export function useMyModerationQuery() {
  const user = useAuthStore((s) => s.user);
  const isMember = !!user && (user.role === 'ALUMNI' || user.role === 'STUDENT') && user.approved;
  return useQuery({
    queryKey: [...KEY, 'me'],
    queryFn: () => apiRequest<{ data: { department?: string; batches: ModeratedBatch[] } }>('/moderation/me').then((r) => r.data),
    enabled: isMember,
    staleTime: 30_000,
  });
}

export function useModApprovalsQuery() {
  return useQuery({
    queryKey: [...KEY, 'approvals'],
    queryFn: () => apiRequest<{ data: ModApproval[] }>('/moderation/approvals').then((r) => r.data),
  });
}

export function useModReportsQuery() {
  return useQuery({
    queryKey: [...KEY, 'reports'],
    queryFn: () => apiRequest<{ data: ModReport[] }>('/moderation/reports').then((r) => r.data),
  });
}

export function useBatchMembersQuery(batchId: string | undefined) {
  return useQuery({
    queryKey: [...KEY, 'members', batchId],
    queryFn: () => apiRequest<{ data: ModMember[] }>(`/moderation/batches/${batchId}/members`).then((r) => r.data),
    enabled: !!batchId,
  });
}

function useModMutation<T>(fn: (input: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: KEY });
      void queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
  });
}

export const useModApproveMutation = () =>
  useModMutation((userId: string) => apiRequest(`/moderation/approvals/${userId}/approve`, { method: 'POST' }));

export const useModFlagMutation = () =>
  useModMutation(({ userId, note }: { userId: string; note: string }) =>
    apiRequest(`/moderation/approvals/${userId}/flag`, { method: 'POST', body: { note } }),
  );

export const useModReportMutation = () =>
  useModMutation(({ reportId, action }: { reportId: string; action: 'dismiss' | 'remove' }) =>
    apiRequest(`/moderation/reports/${reportId}/${action}`, { method: 'POST' }),
  );
