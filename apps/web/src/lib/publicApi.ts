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

/** Unauthenticated university branding + registration options, straight from the DB. */
export function usePublicMeta() {
  return useQuery({
    queryKey: ['public-meta'],
    queryFn: () => apiRequest<{ data: PublicMeta }>('/public/meta').then((r) => r.data),
    staleTime: 5 * 60_000,
  });
}
