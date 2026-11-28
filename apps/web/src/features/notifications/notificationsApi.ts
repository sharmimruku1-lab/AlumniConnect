import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/apiClient';

/** Shapes mirror the backend's actual JSON responses — see apps/api's notifications module. */
export type NotificationType = 'CONNECTION_REQUEST' | 'CONNECTION_ACCEPTED' | 'REFERRAL_REQUEST' | 'POST_COMMENT' | 'NEW_MESSAGE' | 'MODERATOR_UPDATE';

export interface ApiNotification {
  id: string;
  type: NotificationType;
  message: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

const notificationsKey = ['notifications'] as const;

/**
 * "Reliable, not real-time" (docs/planning/MVP_ROADMAP.md Stage 4) — polled every 20s
 * rather than pushed over a socket. Good enough for the SRS's actual wording
 * ("work reliably") without the operational risk of a second transport.
 */
export function useNotificationsQuery() {
  return useQuery({
    queryKey: notificationsKey,
    queryFn: () =>
      apiRequest<{ data: ApiNotification[]; unreadCount: number }>('/notifications?limit=20'),
    refetchInterval: 20_000,
  });
}

export function useMarkNotificationsReadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { ids?: string[]; all?: boolean }) =>
      apiRequest('/notifications/read', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationsKey }),
  });
}
