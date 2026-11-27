import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Card, CardTitle, Field, PageHeader, PasswordInput, SubmitButton } from '@/components/ui';
import { ApiError, apiRequest } from '@/lib/apiClient';
import { isAdminRole } from '@/lib/roles';
import { useAuthStore } from '@/stores/useAuthStore';
import { type EmailPrefs, useEmailPrefsQuery, useUpdateEmailPrefsMutation } from './emailPrefsApi';

const EMAIL_OPTIONS: { key: keyof EmailPrefs; label: string; hint: string }[] = [
  { key: 'connections', label: 'Connection requests', hint: 'When someone wants to connect, or accepts your request' },
  { key: 'referrals', label: 'Referral requests', hint: 'When someone asks you for a referral on a job you posted' },
  { key: 'messages', label: 'Unread messages', hint: "If a message is still unread after 10 minutes (at most one an hour per chat)" },
  { key: 'comments', label: 'Comments on your posts', hint: 'At most one email an hour per post' },
];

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

  const isAdmin = isAdminRole(user?.role);
  const { data: prefs } = useEmailPrefsQuery(!isAdmin);
  const updatePrefs = useUpdateEmailPrefsMutation();

  if (!user) return null;
  return (
    <>
      <PageHeader title="Settings" subtitle="Your account, password and email notifications." />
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

      {!isAdmin && (
        <Card className="p-5">
          <div className="mb-1">
            <CardTitle>Email notifications</CardTitle>
          </div>
          <p className="mb-3 font-sans text-xs font-medium text-muted">
            Account emails (verification, password reset, approval decisions) are always sent. Choose which optional ones you want:
          </p>
          {EMAIL_OPTIONS.map((o) => (
            <label key={o.key} className="flex cursor-pointer items-start gap-3 border-t border-line py-2.5 first:border-t-0">
              <input
                type="checkbox"
                checked={prefs?.[o.key] ?? false}
                disabled={!prefs || updatePrefs.isPending}
                onChange={(e) => updatePrefs.mutate({ [o.key]: e.target.checked })}
                className="mt-1 h-4 w-4"
              />
              <span>
                <span className="block font-display text-[13px] font-bold text-ink">{o.label}</span>
                <span className="block font-sans text-xs font-medium text-muted">{o.hint}</span>
              </span>
            </label>
          ))}
        </Card>
      )}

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
