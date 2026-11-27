import { type FormEvent, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { AuthLayout } from './AuthLayout';
import { Input, SubmitButton, PasswordInput } from '@/components/ui';
import { ApiError, apiRequest } from '@/lib/apiClient';

export function ResetPasswordScreen() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get('token') ?? '');
  const invited = params.get('invite') === '1';
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const reset = useMutation({
    mutationFn: () => apiRequest('/auth/reset-password', { method: 'POST', body: { token: token.trim(), newPassword } }),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    reset.mutate(undefined, {
      onSuccess: () => navigate('/login'),
      onError: (err) => setError(err instanceof ApiError ? err.message : 'Something went wrong'),
    });
  }

  return (
    <AuthLayout>
      <h1 className="font-display text-2xl font-extrabold text-ink">{invited ? 'Welcome — set your password' : 'Choose a new password'}</h1>
      <p className="mt-1.5 font-sans text-sm text-muted">
        {invited
          ? 'You have been invited as an administrator. Choose a password to activate your account.'
          : params.get('token')
            ? 'Pick a new password for your account.'
            : 'Paste the reset token you received, then pick a new password.'}
      </p>
      <form onSubmit={handleSubmit} className="mt-7 flex flex-col gap-3.5">
        {!params.get('token') && (
          <Input value={token} onChange={(e) => setToken(e.target.value)} placeholder="Reset token" aria-label="Reset token" required />
        )}
        <PasswordInput value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password (8+ characters)" aria-label="New password" minLength={8} required autoComplete="new-password" />
        {error && <p className="font-sans text-xs font-semibold text-danger">{error}</p>}
        <SubmitButton type="submit" disabled={reset.isPending}>
          {reset.isPending ? 'Saving…' : 'Reset password'}
        </SubmitButton>
      </form>
      <p className="mt-[22px] font-sans text-[13px] font-medium text-muted">
        <Link to="/login" className="font-bold text-primary-dark">
          Back to log in
        </Link>
      </p>
    </AuthLayout>
  );
}
