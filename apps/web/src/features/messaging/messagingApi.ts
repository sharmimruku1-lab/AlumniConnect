import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/apiClient';

/** Shapes mirror the backend's actual JSON responses — see apps/api's messaging module. */
export interface ApiConversation {
  id: string;
  participant: { id: string; name: string; avatar: string };
  lastMessage: { text: string; createdAt: string } | null;
}

export interface ApiMessage {
  id: string;
  text: string;
  createdAt: string;
  sender: { id: string; name: string; avatar: string };
}

const conversationsKey = ['conversations'] as const;
const messagesKey = (conversationId: string) => ['conversations', conversationId, 'messages'] as const;

/** Polled, not socket-pushed — see notificationsApi.ts for the same "reliable, not real-time" rationale. */
export function useConversationsQuery() {
  return useQuery({
    queryKey: conversationsKey,
    queryFn: () => apiRequest<{ data: ApiConversation[] }>('/conversations').then((r) => r.data),
    refetchInterval: 20_000,
  });
}

export function useStartConversationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (recipientId: string) =>
      apiRequest<{ data: ApiConversation }>('/conversations', { method: 'POST', body: { recipientId } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: conversationsKey }),
  });
}

export function useMessagesQuery(conversationId: string | null) {
  return useQuery({
    queryKey: messagesKey(conversationId ?? ''),
    queryFn: () =>
      apiRequest<{ data: ApiMessage[] }>(`/conversations/${conversationId}/messages?limit=50`).then((r) => r.data),
    enabled: !!conversationId,
    refetchInterval: 8_000,
  });
}

export function useSendMessageMutation(conversationId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (text: string) =>
      apiRequest<{ data: ApiMessage }>(`/conversations/${conversationId}/messages`, {
        method: 'POST',
        body: { text },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: messagesKey(conversationId ?? '') });
      queryClient.invalidateQueries({ queryKey: conversationsKey });
    },
  });
}
