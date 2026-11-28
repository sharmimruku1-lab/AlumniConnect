import { useQuery } from '@tanstack/react-query';
import { apiRequest } from './apiClient';

export interface PublicMeta {
  universityName: string;
  emailDomain: string;
  departments: string[];
  gradYears: string[];
  alumniCount: number;
  faces: string[];
}

export interface PublicBatch {
  id: string;
  number: number;
  label: string;
  graduationYear: number | null;
}

/** A department's active batches ("51st batch"…), newest first. Public: numbers only. */
export function usePublicBatches(department: string | undefined) {
  return useQuery({
    queryKey: ['public-batches', department],
    queryFn: () =>
      apiRequest<{ data: PublicBatch[] }>(`/public/batches?department=${encodeURIComponent(department!)}`).then((r) => r.data),
    enabled: !!department,
    staleTime: 60_000,
  });
}

/** Unauthenticated university branding + registration options, straight from the DB. */
export function usePublicMeta() {
  return useQuery({
    queryKey: ['public-meta'],
    queryFn: () => apiRequest<{ data: PublicMeta }>('/public/meta').then((r) => r.data),
    staleTime: 5 * 60_000,
  });
}
