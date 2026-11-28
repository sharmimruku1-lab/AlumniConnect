import { useInfiniteQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/apiClient';
import type { ApiPerson } from '@/features/network/networkApi';

export function useSearchQuery(params: { q: string; department: string; gradYear: string; batchId: string }) {
  return useInfiniteQuery({
    queryKey: ['search', params],
    queryFn: ({ pageParam }: { pageParam?: string }) => {
      const qs = new URLSearchParams({ limit: '20' });
      if (params.q) qs.set('q', params.q);
      if (params.department) qs.set('department', params.department);
      if (params.gradYear) qs.set('gradYear', params.gradYear);
      if (params.batchId) qs.set('batchId', params.batchId);
      if (pageParam) qs.set('cursor', pageParam);
      return apiRequest<{ data: ApiPerson[]; pageInfo: { nextCursor: string | null } }>(`/search/alumni?${qs}`);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.pageInfo.nextCursor ?? undefined,
  });
}
