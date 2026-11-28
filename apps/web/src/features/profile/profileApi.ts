import { avatarFor } from '@/lib/avatar';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/apiClient';

/**
 * Shapes mirror the backend's actual JSON responses (see apps/api's Prisma
 * models and docs/reference/API.md) rather than a hand-designed "nice" shape —
 * packages/shared was deliberately deferred (architecture doc deviation #1),
 * so these live here instead of being generated from the backend's Zod
 * schemas.
 */
export interface ApiProfile {
  id: string;
  userId: string;
  fullName: string;
  phone: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  avatarUrl: string | null;
  studentId: string | null;
  department: string;
  faculty: string | null;
  graduationYear: number;
  /** "51st batch", or null while the member isn't in a batch yet. */
  batch: string | null;
  batchId: string | null;
  cgpa: number | null;
  currentCompany: string | null;
  jobTitle: string | null;
  industry: string | null;
  experienceYears: number | null;
  country: string | null;
  city: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  portfolioUrl: string | null;
  personalSiteUrl: string | null;
  careerSummary: string | null;
  bio: string | null;
  interests: string | null;
  cover: string | null;
}

export interface ApiMe {
  id: string;
  email: string;
  role: string;
  status: string;
  profile: ApiProfile;
  stats?: ApiProfileStats;
  /** Batches this member moderates, e.g. ["51st batch"]. */
  moderates?: string[];
}

export interface ApiProfileStats {
  connections: number;
  posts: number;
}

export interface ApiPublicProfile {
  userId: string;
  fullName: string;
  avatarUrl: string | null;
  department: string;
  graduationYear: number;
  batch: string | null;
  moderates?: string[];
  jobTitle: string | null;
  currentCompany: string | null;
  city: string | null;
  country: string | null;
  bio: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  portfolioUrl: string | null;
  personalSiteUrl: string | null;
  cover: string | null;
  career: ApiCareerEntry[];
  skills: ApiUserSkill[];
  stats?: ApiProfileStats;
  /** Only present when the viewer is an admin with this user in scope. */
  adminView: { email: string; phone: string | null; studentId: string | null; state: string } | null;
}

export interface ApiCareerEntry {
  id: string;
  company: string;
  position: string;
  employmentType: string | null;
  startDate: string;
  endDate: string | null;
  description: string | null;
}

export interface ApiUserSkill {
  id: string;
  proficiency: number;
  skill: { id: string; name: string; category: string };
}

const meKey = ['me'] as const;
const careerKey = ['me', 'career'] as const;
const skillsKey = ['me', 'skills'] as const;

export function useProfileQuery() {
  return useQuery({
    queryKey: meKey,
    queryFn: () => apiRequest<{ data: ApiMe }>('/me').then((r) => r.data),
  });
}

export function useAlumniProfileQuery(userId: string | undefined) {
  return useQuery({
    queryKey: ['alumni', userId],
    queryFn: () => apiRequest<{ data: ApiPublicProfile }>(`/alumni/${userId}`).then((r) => r.data),
    enabled: !!userId,
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<Omit<ApiProfile, 'batch'>>) =>
      apiRequest<{ data: ApiProfile }>('/me', { method: 'PATCH', body: patch }).then((r) => r.data),
    onSuccess: (updated) => {
      queryClient.setQueryData<ApiMe | undefined>(meKey, (prev) => (prev ? { ...prev, profile: updated } : prev));
      // A newly chosen batch opens the batch feed.
      if ('batchId' in updated) void queryClient.invalidateQueries({ queryKey: ['communities', 'mine'] });
    },
  });
}

export function useCareerEntriesQuery() {
  return useQuery({
    queryKey: careerKey,
    queryFn: () => apiRequest<{ data: ApiCareerEntry[] }>('/me/career').then((r) => r.data),
  });
}

export function useAddCareerEntryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { company: string; position: string; startDate: string }) =>
      apiRequest<{ data: ApiCareerEntry }>('/me/career', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: careerKey }),
  });
}

export function useDeleteCareerEntryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/me/career/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: careerKey }),
  });
}

export function useSkillsQuery() {
  return useQuery({
    queryKey: skillsKey,
    queryFn: () => apiRequest<{ data: ApiUserSkill[] }>('/me/skills').then((r) => r.data),
  });
}

export function useAddSkillMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; category: string; proficiency?: number }) =>
      apiRequest<{ data: ApiUserSkill }>('/me/skills', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: skillsKey }),
  });
}

export function useRemoveSkillMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userSkillId: string) => apiRequest(`/me/skills/${userSkillId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: skillsKey }),
  });
}

/**
 * Convenience view over useProfileQuery for the shell chrome (TopBar,
 * Sidebar) and Feed, which only need a handful of display fields with
 * sensible fallbacks — avoids every consumer re-deriving null-coalescing
 * logic for a profile that may still be loading.
 */
export function useDisplayProfile() {
  const { data } = useProfileQuery();
  const profile = data?.profile;
  return {
    name: profile?.fullName ?? '',
    avatar: profile ? avatarFor(profile.userId, profile.fullName, profile.avatarUrl) : '',
    department: profile?.department ?? '',
    gradYear: profile ? String(profile.graduationYear) : '',
    /** "51st batch", or null while not in a batch. */
    batch: profile?.batch ?? null,
    batchId: profile?.batchId ?? null,
    moderates: data?.moderates ?? [],
  };
}
