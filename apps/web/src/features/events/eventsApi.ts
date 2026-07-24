import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/apiClient';

/** Shapes mirror the backend's actual JSON responses — see apps/api's events module. */
export type RsvpStatus = 'GOING' | 'INTERESTED' | 'NOT_GOING';

export interface ApiEvent {
  id: string;
  title: string;
  description: string;
  location: string | null;
  startAt: string;
  endAt: string | null;
  createdAt: string;
  createdBy: { id: string; name: string; avatar: string };
  goingCount: number;
  myStatus: RsvpStatus | null;
}

export interface ApiAttendee {
  id: string;
  name: string;
  avatar: string;
}

interface PageInfo {
  nextCursor: string | null;
  hasMore: boolean;
}

interface CreateEventInput {
  title: string;
  description: string;
  location?: string;
  startAt: string;
  endAt?: string;
}

const eventsKey = ['events'] as const;
const attendeesKey = (eventId: string) => ['events', eventId, 'attendees'] as const;

export function useEventsQuery() {
  return useInfiniteQuery({
    queryKey: eventsKey,
    queryFn: ({ pageParam }: { pageParam?: string }) =>
      apiRequest<{ data: ApiEvent[]; pageInfo: PageInfo }>(
        `/events?limit=20${pageParam ? `&cursor=${pageParam}` : ''}`,
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.pageInfo.nextCursor ?? undefined,
  });
}

export function useCreateEventMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateEventInput) =>
      apiRequest<{ data: ApiEvent }>('/events', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: eventsKey }),
  });
}

export function useDeleteEventMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) => apiRequest(`/events/${eventId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: eventsKey }),
  });
}

export function useRsvpMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, status }: { eventId: string; status: RsvpStatus }) =>
      apiRequest<{ data: ApiEvent }>(`/events/${eventId}/rsvp`, { method: 'POST', body: { status } }),
    onSuccess: (_res, { eventId }) => {
      queryClient.invalidateQueries({ queryKey: eventsKey });
      queryClient.invalidateQueries({ queryKey: attendeesKey(eventId) });
    },
  });
}

export function useAttendeesQuery(eventId: string | null) {
  return useQuery({
    queryKey: attendeesKey(eventId ?? ''),
    queryFn: () => apiRequest<{ data: ApiAttendee[] }>(`/events/${eventId}/attendees`).then((r) => r.data),
    enabled: !!eventId,
  });
}
