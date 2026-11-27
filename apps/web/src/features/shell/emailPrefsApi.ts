import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/apiClient';

export interface EmailPrefs {
  connections: boolean;
  referrals: boolean;
  messages: boolean;
  comments: boolean;
}

const key = ['email-preferences'] as const;

export function useEmailPrefsQuery(enabled: boolean) {
  return useQuery({
    queryKey: key,
    queryFn: () => apiRequest<{ data: EmailPrefs }>('/me/email-preferences').then((r) => r.data),
    enabled,
  });
}

export function useUpdateEmailPrefsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<EmailPrefs>) => apiRequest<{ data: EmailPrefs }>('/me/email-preferences', { method: 'PATCH', body: patch }),
    onSuccess: (res) => queryClient.setQueryData(key, res.data),
  });
}
