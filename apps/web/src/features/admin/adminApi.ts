import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/apiClient';

/** Shapes mirror the backend's actual JSON responses — see apps/api's admin module. */
export interface ApiAdminStats {
  totalAlumni: number;
  activeUsers: number;
  jobPosts: number;
  upcomingEvents: number;
}

export interface ApiPendingVerification {
  id: string;
  name: string;
  department: string;
  studentId: string;
  gradYear: string;
  avatar: string;
}

export interface ApiModerationItem {
  id: string; // report id
  reason: string;
  reportedBy: string;
  post: { id: string; text: string; department: string | null };
}

const statsKey = ['admin', 'stats'] as const;
const verificationQueueKey = ['admin', 'verification-queue'] as const;
const moderationQueueKey = ['admin', 'moderation-queue'] as const;

export function useAdminStatsQuery() {
  return useQuery({
    queryKey: statsKey,
    queryFn: () => apiRequest<{ data: ApiAdminStats }>('/admin/stats').then((r) => r.data),
  });
}

export function useVerificationQueueQuery() {
  return useQuery({
    queryKey: verificationQueueKey,
    queryFn: () => apiRequest<{ data: ApiPendingVerification[] }>('/admin/verification-queue').then((r) => r.data),
  });
}

export function useApproveVerificationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => apiRequest(`/admin/verification-queue/${userId}/approve`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: verificationQueueKey });
      queryClient.invalidateQueries({ queryKey: statsKey });
    },
  });
}

export function useRejectVerificationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => apiRequest(`/admin/verification-queue/${userId}/reject`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: verificationQueueKey });
      queryClient.invalidateQueries({ queryKey: statsKey });
    },
  });
}

export function useModerationQueueQuery() {
  return useQuery({
    queryKey: moderationQueueKey,
    queryFn: () => apiRequest<{ data: ApiModerationItem[] }>('/admin/moderation-queue').then((r) => r.data),
  });
}

export function useDismissReportMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reportId: string) => apiRequest(`/admin/moderation-queue/${reportId}/dismiss`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: moderationQueueKey }),
  });
}

export function useRemoveReportedPostMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reportId: string) => apiRequest(`/admin/moderation-queue/${reportId}/remove`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: moderationQueueKey }),
  });
}

export interface ApiAdmin {
  id: string;
  name: string;
  email: string;
  role: 'SUPER_ADMIN' | 'DEPT_ADMIN';
  department: string | null;
  status: 'EMAIL_VERIFIED' | 'SUSPENDED' | 'REGISTERED';
  mustChangePassword: boolean;
}

const adminsKey = ['admin', 'admins'] as const;

export function useAdminsQuery(enabled: boolean) {
  return useQuery({
    queryKey: adminsKey,
    queryFn: () => apiRequest<{ data: ApiAdmin[] }>('/admin/admins').then((r) => r.data),
    enabled,
  });
}

export function useCreateAdminMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; email: string; department: string }) =>
      apiRequest<{ data: { admin: ApiAdmin; temporaryPassword: string } }>('/admin/admins', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminsKey }),
  });
}

export function useSetAdminStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'EMAIL_VERIFIED' | 'SUSPENDED' }) =>
      apiRequest(`/admin/admins/${id}`, { method: 'PATCH', body: { status } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminsKey }),
  });
}

export function useResetAdminPasswordMutation() {
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<{ data: { temporaryPassword: string } }>(`/admin/admins/${id}/reset-password`, { method: 'POST' }),
  });
}
