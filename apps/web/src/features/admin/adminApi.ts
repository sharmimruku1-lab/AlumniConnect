import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
  /** "51st batch", or null if they didn't choose one. */
  batch: string | null;
  /** Set when a batch moderator passed the decision to the admin. */
  flag: { by: string; note: string | null; at: string } | null;
}

export interface ApiModerationItem {
  id: string; // report id
  reason: string;
  reportedBy: string;
  post: { id: string; text: string; department: string | null };
  /** "Department feed" or the batch feed it was posted in ("51st batch"). */
  feed: string;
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

export function useVerificationQueueQuery(enabled = true) {
  return useQuery({
    queryKey: verificationQueueKey,
    queryFn: () => apiRequest<{ data: ApiPendingVerification[] }>('/admin/verification-queue').then((r) => r.data),
    enabled,
    refetchInterval: enabled ? 30_000 : false, // keeps the Approvals badge fresh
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

export function useModerationQueueQuery(enabled = true) {
  return useQuery({
    queryKey: moderationQueueKey,
    queryFn: () => apiRequest<{ data: ApiModerationItem[] }>('/admin/moderation-queue').then((r) => r.data),
    enabled,
    refetchInterval: enabled ? 60_000 : false,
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
    /** `department` empty or omitted = add to the pool, assign later. */
    mutationFn: (input: { name: string; email: string; department?: string }) =>
      apiRequest<{ data: { admin: ApiAdmin; invited: true; devInviteLink?: string } }>('/admin/admins', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminsKey }),
  });
}

export function useSetAdminStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, department }: { id: string; status: 'EMAIL_VERIFIED' | 'SUSPENDED'; department?: string }) =>
      apiRequest(`/admin/admins/${id}`, { method: 'PATCH', body: { status, ...(department ? { department } : {}) } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminsKey }),
  });
}

export function useResetAdminPasswordMutation() {
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<{ data: { invited: true; devInviteLink?: string } }>(`/admin/admins/${id}/reset-password`, { method: 'POST' }),
  });
}

export type UserState = 'active' | 'pending' | 'suspended' | 'unverified';

export interface ApiAdminUserRow {
  id: string;
  name: string;
  email: string;
  avatar: string;
  department: string;
  gradYear: string;
  batchId: string | null;
  batch: string | null;
  studentId: string;
  title: string;
  state: UserState;
  joinedAt: string;
}

export interface ApiAdminUserDetail extends ApiAdminUserRow {
  phone: string | null;
  city: string | null;
  country: string | null;
  activity: { posts: number; comments: number; connections: number; jobs: number; reportsAgainst: number };
  history: { id: string; action: string; details: string | null; actor: string; at: string }[];
}

export function useAdminUsersQuery(params: { q: string; state: string; department: string; batch?: string }) {
  return useInfiniteQuery({
    queryKey: ['admin', 'users', params],
    queryFn: ({ pageParam }: { pageParam?: string }) => {
      const qs = new URLSearchParams({ limit: '20' });
      if (params.q) qs.set('q', params.q);
      if (params.state) qs.set('state', params.state);
      if (params.department) qs.set('department', params.department);
      if (params.batch) qs.set('batch', params.batch);
      if (pageParam) qs.set('cursor', pageParam);
      return apiRequest<{ data: ApiAdminUserRow[]; pageInfo: { nextCursor: string | null } }>(`/admin/users?${qs}`);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.pageInfo.nextCursor ?? undefined,
  });
}

export function useAdminUserDetailQuery(userId: string | null) {
  return useQuery({
    queryKey: ['admin', 'user', userId],
    queryFn: () => apiRequest<{ data: ApiAdminUserDetail }>(`/admin/users/${userId}`).then((r) => r.data),
    enabled: !!userId,
  });
}

function invalidateUsers(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
  queryClient.invalidateQueries({ queryKey: ['admin', 'user'] });
  queryClient.invalidateQueries({ queryKey: statsKey });
  queryClient.invalidateQueries({ queryKey: verificationQueueKey });
}

export function useSuspendUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiRequest(`/admin/users/${id}/suspend`, { method: 'POST', body: { reason } }),
    onSuccess: () => invalidateUsers(queryClient),
  });
}

export function useReactivateUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note?: string }) =>
      apiRequest(`/admin/users/${id}/reactivate`, { method: 'POST', body: { note } }),
    onSuccess: () => invalidateUsers(queryClient),
  });
}

export interface ApiDepartment {
  id: string;
  name: string;
  alumni: number;
  pending: number;
  admins: number;
  activeAdmins: number;
  /** No active admin: nobody can approve this department's applicants. */
  needsAdmin: boolean;
}

export interface ApiAuditEntry {
  id: string;
  action: string;
  actor: string;
  actorDepartment: string | null;
  target: string | null;
  details: string | null;
  at: string;
}

const departmentsKey = ['admin', 'departments'] as const;

export function useDepartmentsQuery() {
  return useQuery({
    queryKey: departmentsKey,
    queryFn: () => apiRequest<{ data: ApiDepartment[] }>('/admin/departments').then((r) => r.data),
  });
}

function useDepartmentMutation<TVars, TRes = unknown>(fn: (v: TVars) => Promise<TRes>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: departmentsKey });
      queryClient.invalidateQueries({ queryKey: ['public-meta'] }); // register/filter dropdowns
      queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
  });
}

/** Creates a department and assigns an existing admin to it (picked by id — no email to retype). */
export const useCreateDepartmentMutation = () =>
  useDepartmentMutation((input: { name: string; adminId: string }) =>
    apiRequest<{ data: { department: { id: string; name: string }; admin: { id: string; email: string }; invited: boolean; devInviteLink?: string } }>(
      '/admin/departments',
      { method: 'POST', body: input },
    ),
  );

/** Assigns an existing admin to a department (moving them if they manage another one); they're emailed. */
export const useAssignAdminMutation = () =>
  useDepartmentMutation(({ adminId, department }: { adminId: string; department: string }) =>
    apiRequest<{ data: ApiAdmin }>(`/admin/admins/${adminId}`, { method: 'PATCH', body: { department } }),
  );
export const useRenameDepartmentMutation = () =>
  useDepartmentMutation(({ id, name }: { id: string; name: string }) =>
    apiRequest(`/admin/departments/${id}`, { method: 'PATCH', body: { name } }),
  );
export const useDeleteDepartmentMutation = () =>
  useDepartmentMutation((id: string) => apiRequest(`/admin/departments/${id}`, { method: 'DELETE' }));

export function useAuditLogQuery() {
  return useQuery({
    queryKey: ['admin', 'audit-log'],
    queryFn: () => apiRequest<{ data: ApiAuditEntry[] }>('/admin/audit-log').then((r) => r.data),
  });
}

// ---- Department admin: read-only view of the department's content -------------

export interface ApiPerson { id: string; name: string; avatar: string }
export interface ApiContentPost {
  id: string;
  author: ApiPerson;
  community: string;
  text: string;
  isPoll: boolean;
  poll: { options: { id: string; label: string; votes: number; pct: number }[] } | null;
  likeCount: number;
  comments: { id: string; author: ApiPerson; text: string; createdAt: string }[];
  createdAt: string;
}
export interface ApiContentJob {
  id: string; title: string; company: string; location: string | null; type: string; description: string;
  applyUrl: string | null; referralRequests: number; postedBy: ApiPerson; createdAt: string;
}
export interface ApiContentEvent {
  id: string; title: string; description: string; location: string | null; startAt: string; endAt: string | null;
  going: number; interested: number; createdBy: ApiPerson; createdAt: string;
}
export interface ApiUserActivity {
  posts: ApiContentPost[];
  comments: { id: string; text: string; createdAt: string; post: { id: string; text: string; author: ApiPerson } }[];
  jobs: ApiContentJob[];
  events: ApiContentEvent[];
  rsvps: { eventId: string; title: string; startAt: string; status: string }[];
  connections: (ApiPerson & { department: string; gradYear: string })[];
}

function useContentList<T>(kind: 'posts' | 'jobs' | 'events') {
  return useInfiniteQuery({
    queryKey: ['admin', 'content', kind],
    queryFn: ({ pageParam }: { pageParam?: string }) => {
      const qs = new URLSearchParams({ limit: '20' });
      if (pageParam) qs.set('cursor', pageParam);
      return apiRequest<{ data: T[]; pageInfo: { nextCursor: string | null } }>(`/admin/content/${kind}?${qs}`);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.pageInfo.nextCursor ?? undefined,
  });
}
export const useContentPostsQuery = () => useContentList<ApiContentPost>('posts');
export const useContentJobsQuery = () => useContentList<ApiContentJob>('jobs');
export const useContentEventsQuery = () => useContentList<ApiContentEvent>('events');

export function useUserActivityQuery(userId: string | null) {
  return useQuery({
    queryKey: ['admin', 'user-activity', userId],
    queryFn: () => apiRequest<{ data: ApiUserActivity }>(`/admin/users/${userId}/activity`).then((r) => r.data),
    enabled: !!userId,
  });
}

/* ------------------------------------------------------------ Batches */

export interface ApiBatchModerator {
  id: string;
  name: string;
  avatar: string;
  since: string;
}

export interface ApiBatch {
  id: string;
  number: number;
  label: string;
  graduationYear: number | null;
  archived: boolean;
  memberCount: number;
  pendingCount: number;
  openReports: number;
  canDelete: boolean;
  moderators: ApiBatchModerator[];
}

export interface ApiModeratorCandidate {
  id: string;
  name: string;
  avatar: string;
  batch: string | null;
  inBatch: boolean;
}

export interface ApiBatchActivity {
  id: string;
  action: string;
  actor: string;
  actorIsModerator: boolean;
  target: string | null;
  details: string | null;
  at: string;
}

const batchesKey = ['admin', 'batches'] as const;

export function useBatchesQuery(enabled = true) {
  return useQuery({
    queryKey: batchesKey,
    queryFn: () => apiRequest<{ data: { unplacedMembers: number; batches: ApiBatch[] } }>('/admin/batches').then((r) => r.data),
    enabled,
  });
}

function useBatchMutation<T>(fn: (input: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: batchesKey });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'batch-activity'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'batch-candidates'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });
}

export const useCreateBatchMutation = () =>
  useBatchMutation((input: { number: number; graduationYear?: number | null }) =>
    apiRequest('/admin/batches', { method: 'POST', body: input }),
  );

export const useUpdateBatchMutation = () =>
  useBatchMutation(({ id, ...patch }: { id: string; number?: number; graduationYear?: number | null; archived?: boolean }) =>
    apiRequest(`/admin/batches/${id}`, { method: 'PATCH', body: patch }),
  );

export const useDeleteBatchMutation = () => useBatchMutation((id: string) => apiRequest(`/admin/batches/${id}`, { method: 'DELETE' }));

export const useAddModeratorMutation = () =>
  useBatchMutation(({ batchId, userId }: { batchId: string; userId: string }) =>
    apiRequest(`/admin/batches/${batchId}/moderators`, { method: 'POST', body: { userId } }),
  );

export const useRemoveModeratorMutation = () =>
  useBatchMutation(({ batchId, userId }: { batchId: string; userId: string }) =>
    apiRequest(`/admin/batches/${batchId}/moderators/${userId}`, { method: 'DELETE' }),
  );

export const useSetMemberBatchMutation = () =>
  useBatchMutation(({ userId, batchId }: { userId: string; batchId: string | null }) =>
    apiRequest(`/admin/users/${userId}/batch`, { method: 'PUT', body: { batchId } }),
  );

export function useModeratorCandidatesQuery(batchId: string | null) {
  return useQuery({
    queryKey: ['admin', 'batch-candidates', batchId],
    queryFn: () => apiRequest<{ data: ApiModeratorCandidate[] }>(`/admin/batches/${batchId}/candidates`).then((r) => r.data),
    enabled: !!batchId,
  });
}

export function useBatchActivityQuery() {
  return useQuery({
    queryKey: ['admin', 'batch-activity'],
    queryFn: () => apiRequest<{ data: ApiBatchActivity[] }>('/admin/batch-activity').then((r) => r.data),
  });
}
