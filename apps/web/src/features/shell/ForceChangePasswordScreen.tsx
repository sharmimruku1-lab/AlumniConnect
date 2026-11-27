import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Card, Field, SubmitButton, PasswordInput } from '@/components/ui';
import { ApiError, apiRequest } from '@/lib/apiClient';
import { useAuthStore } from '@/stores/useAuthStore';

/** Safety net: blocks the app until an account flagged "must change password" picks its own. Invited admins normally set theirs via the emailed link instead. */
export function ForceChangePasswordScreen() {
  const navigate = useNavigate();
  const clearSession = useAuthStore((s) => s.clearSession);
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [error, setError] = useState<string | null>(null);

  const change = useMutation({
    mutationFn: () => apiRequest('/auth/password', { method: 'PATCH', body: { currentPassword, newPassword } }),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    change.mutate(undefined, {
      // The server ends every session on a password change, so log in again.
      onSuccess: () => {
        clearSession();
        navigate('/login');
      },
      onError: (err) => setError(err instanceof ApiError ? err.message : 'Something went wrong'),
    });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-primary-tint/40 p-6">
      <Card className="w-full max-w-md p-8">
        <h1 className="font-display text-xl font-extrabold text-ink">Choose your own password</h1>
        <p className="mt-1.5 font-sans text-sm text-muted">
          You signed in with a temporary password. Set a new one to continue — you'll log in again afterwards.
        </p>
        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3.5">
          <Field label="Temporary password">
            <PasswordInput value={currentPassword} onChange={(e) => setCurrent(e.target.value)} required autoComplete="current-password" />
          </Field>
          <Field label="New password (8+ characters)">
            <PasswordInput value={newPassword} onChange={(e) => setNew(e.target.value)} minLength={8} required autoComplete="new-password" />
          </Field>
          {error && <p className="font-sans text-xs font-semibold text-danger">{error}</p>}
          <SubmitButton type="submit" disabled={change.isPending}>
            {change.isPending ? 'Saving…' : 'Set password'}
          </SubmitButton>
        </form>
      </Card>
    </div>
  );
}
