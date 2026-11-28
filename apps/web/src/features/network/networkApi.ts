import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/apiClient';
import type { ConnectionStatus } from '@/types';

/** Shapes mirror the backend's actual JSON responses — see apps/api's connections.service.ts. */
export interface ApiPerson {
  id: string;
  name: string;
  title: string;
  department: string;
  gradYear: string;
  /** "51st batch" — from search results; null when not in a batch. */
  batch?: string | null;
  avatar: string;
  status: ConnectionStatus;
}

export interface ApiConnectionRequest {
  id: string; // the requester's user id
  name: string;
  title: string;
  department: string;
  gradYear: string;
  avatar: string;
  connectionId: string; // pass this to respond/remove, not `id`
  mutual: number;
}

export type ApiConnection = Omit<ApiPerson, 'status'>;

interface PageInfo {
  nextCursor: string | null;
  hasMore: boolean;
}

const requestsKey = ['connection-requests'] as const;
const connectionsKey = ['connections'] as const;
const discoverKey = ['discover'] as const;

export function useDiscoverQuery(filters: { department: string; gradYear: string; batchId: string } = { department: '', gradYear: '', batchId: '' }) {
  return useInfiniteQuery({
    queryKey: [...discoverKey, filters],
    queryFn: ({ pageParam }: { pageParam?: string }) => {
      const query = new URLSearchParams({ limit: '20' });
      if (filters.department) query.set('department', filters.department);
      if (filters.gradYear) query.set('gradYear', filters.gradYear);
      if (filters.batchId) query.set('batchId', filters.batchId);
      if (pageParam) query.set('cursor', pageParam);
      return apiRequest<{ data: ApiPerson[]; pageInfo: PageInfo }>(`/discover?${query}`);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.pageInfo.nextCursor ?? undefined,
  });
}

export function useSendConnectionRequestMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (addresseeId: string) => apiRequest('/connections', { method: 'POST', body: { addresseeId } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: discoverKey }),
  });
}

export function useConnectionRequestsQuery(enabled = true) {
  return useQuery({
    queryKey: requestsKey,
    queryFn: () => apiRequest<{ data: ApiConnectionRequest[] }>('/me/connection-requests').then((r) => r.data),
    enabled,
    refetchInterval: enabled ? 30_000 : false, // keeps the nav badge fresh
  });
}

export function useRespondToRequestMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ connectionId, status }: { connectionId: string; status: 'ACCEPTED' | 'REJECTED' }) =>
      apiRequest(`/connections/${connectionId}`, { method: 'PATCH', body: { status } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: requestsKey });
      queryClient.invalidateQueries({ queryKey: connectionsKey });
      queryClient.invalidateQueries({ queryKey: discoverKey });
    },
  });
}

export function useConnectionsQuery() {
  return useQuery({
    queryKey: connectionsKey,
    queryFn: () => apiRequest<{ data: ApiConnection[] }>('/me/connections').then((r) => r.data),
  });
}
