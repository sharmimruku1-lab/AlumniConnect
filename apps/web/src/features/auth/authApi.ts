import { useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/apiClient';
import { useAuthStore, type SessionUser } from '@/stores/useAuthStore';

interface RegisterInput {
  name: string;
  studentId?: string;
  email: string;
  department: string;
  gradYear: string;
  batchId?: string;
  password: string;
}

interface AuthResponse {
  data: { user: SessionUser; accessToken: string };
}

export function useRegisterMutation() {
  return useMutation({
    mutationFn: (input: RegisterInput) =>
      apiRequest<{ data: { id: string; email: string; status: string } }>('/auth/register', {
        method: 'POST',
        body: input,
      }),
  });
}

export function useResendVerificationMutation() {
  return useMutation({
    mutationFn: (email: string) => apiRequest('/auth/resend-verification', { method: 'POST', body: { email } }),
  });
}

export function useVerifyEmailMutation() {
  const setSession = useAuthStore((s) => s.setSession);
  return useMutation({
    mutationFn: (input: { email: string; code: string }) =>
      apiRequest<AuthResponse>('/auth/verify-email', { method: 'POST', body: input }),
    onSuccess: (res) => setSession(res.data.user, res.data.accessToken),
  });
}

export function useLoginMutation() {
  const setSession = useAuthStore((s) => s.setSession);
  return useMutation({
    mutationFn: (input: { email: string; password: string }) =>
      apiRequest<AuthResponse>('/auth/login', { method: 'POST', body: input }),
    onSuccess: (res) => setSession(res.data.user, res.data.accessToken),
  });
}

export function useLogoutMutation() {
  const clearSession = useAuthStore((s) => s.clearSession);
  return useMutation({
    mutationFn: () => apiRequest('/auth/logout', { method: 'POST' }),
    onSettled: () => clearSession(),
  });
}

export function useForgotPasswordMutation() {
  return useMutation({
    mutationFn: (email: string) => apiRequest('/auth/forgot-password', { method: 'POST', body: { email } }),
  });
}
