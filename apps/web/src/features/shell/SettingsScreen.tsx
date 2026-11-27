import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Card, CardTitle, Field, PasswordInput, SubmitButton } from '@/components/ui';
import { ApiError, apiRequest } from '@/lib/apiClient';
import { useAuthStore } from '@/stores/useAuthStore';

const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: 'Super admin',
  DEPT_ADMIN: 'Department admin',
  ALUMNI: 'Member',
  STUDENT: 'Member',
};

/** Account settings for everyone: who you are, and change your password. */
export function SettingsScreen() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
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
      // A password change ends every session on the server, so sign in again.
      onSuccess: () => {
        clearSession();
        navigate('/login');
      },
      onError: (err) => setError(err instanceof ApiError ? err.message : 'Something went wrong'),
    });
  }

  if (!user) return null;
  return (
    <>
      <Card className="p-5">
        <div className="mb-3">
          <CardTitle>Account</CardTitle>
        </div>
        <dl className="grid grid-cols-1 gap-3 font-sans text-sm sm:grid-cols-3">
          <div>
            <dt className="font-display text-[11.5px] font-bold uppercase tracking-wide text-faint">Email</dt>
            <dd className="mt-1 font-semibold text-ink">{user.email}</dd>
          </div>
          <div>
            <dt className="font-display text-[11.5px] font-bold uppercase tracking-wide text-faint">Role</dt>
            <dd className="mt-1 font-semibold text-ink">{ROLE_LABEL[user.role] ?? user.role}</dd>
          </div>
          {user.managedDepartment && (
            <div>
              <dt className="font-display text-[11.5px] font-bold uppercase tracking-wide text-faint">Department</dt>
              <dd className="mt-1 font-semibold text-ink">{user.managedDepartment}</dd>
            </div>
          )}
        </dl>
      </Card>

      <Card className="p-5">
        <div className="mb-3">
          <CardTitle>Change password</CardTitle>
        </div>
        <form onSubmit={handleSubmit} className="flex max-w-sm flex-col gap-3.5">
          <Field label="Current password">
            <PasswordInput value={currentPassword} onChange={(e) => setCurrent(e.target.value)} required autoComplete="current-password" />
          </Field>
          <Field label="New password (8+ characters)">
            <PasswordInput value={newPassword} onChange={(e) => setNew(e.target.value)} minLength={8} required autoComplete="new-password" />
          </Field>
          {error && <p className="font-sans text-xs font-semibold text-danger">{error}</p>}
          <SubmitButton type="submit" disabled={change.isPending}>
            {change.isPending ? 'Saving…' : 'Change password'}
          </SubmitButton>
          <p className="font-sans text-xs font-medium text-muted">You'll be signed out everywhere and asked to log in again.</p>
        </form>
      </Card>
    </>
  );
}
