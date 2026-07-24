import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/apiClient';

/** Shapes mirror the backend's actual JSON responses — see apps/api's jobs module. */
export type JobType = 'FULL_TIME' | 'PART_TIME' | 'INTERNSHIP' | 'CONTRACT';
export type ReferralRequestStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED';

export interface ApiJobPost {
  id: string;
  title: string;
  company: string;
  location: string | null;
  type: JobType;
  description: string;
  applyUrl: string | null;
  createdAt: string;
  postedBy: { id: string; name: string; avatar: string };
}

export interface ApiReferralRequest {
  id: string;
  message: string;
  status: ReferralRequestStatus;
  createdAt: string;
  requester: { id: string; name: string; avatar: string };
}

interface PageInfo {
  nextCursor: string | null;
  hasMore: boolean;
}

interface CreateJobInput {
  title: string;
  company: string;
  location?: string;
  type: JobType;
  description: string;
  applyUrl?: string;
}

const jobsKey = ['jobs'] as const;
const referralRequestsKey = (jobId: string) => ['jobs', jobId, 'referral-requests'] as const;

export function useJobsQuery() {
  return useInfiniteQuery({
    queryKey: jobsKey,
    queryFn: ({ pageParam }: { pageParam?: string }) =>
      apiRequest<{ data: ApiJobPost[]; pageInfo: PageInfo }>(
        `/jobs?limit=20${pageParam ? `&cursor=${pageParam}` : ''}`,
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.pageInfo.nextCursor ?? undefined,
  });
}

export function useCreateJobMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateJobInput) => apiRequest<{ data: ApiJobPost }>('/jobs', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: jobsKey }),
  });
}

export function useDeleteJobMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (jobId: string) => apiRequest(`/jobs/${jobId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: jobsKey }),
  });
}

export function useRequestReferralMutation() {
  return useMutation({
    mutationFn: ({ jobId, message }: { jobId: string; message: string }) =>
      apiRequest(`/jobs/${jobId}/referral-request`, { method: 'POST', body: { message } }),
  });
}

export function useReferralRequestsQuery(jobId: string | null) {
  return useQuery({
    queryKey: referralRequestsKey(jobId ?? ''),
    queryFn: () => apiRequest<{ data: ApiReferralRequest[] }>(`/jobs/${jobId}/referral-requests`).then((r) => r.data),
    enabled: !!jobId,
  });
}
