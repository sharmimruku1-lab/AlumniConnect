import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card } from '@/components/ui';
import { apiRequest } from '@/lib/apiClient';
import { useAuthStore, type SessionUser } from '@/stores/useAuthStore';
import { useLogoutMutation } from '@/features/auth/authApi';

/**
 * Shown instead of the app while an admin hasn't approved the account yet.
 * Polls /me so the app opens by itself the moment approval lands.
 */
export function PendingApprovalScreen() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const logout = useLogoutMutation();

  async function check() {
    try {
      const me = await apiRequest<{ data: SessionUser }>('/me');
      if (me.data.approved) setSession(me.data, useAuthStore.getState().accessToken!);
    } catch {
      /* transient — the next poll retries */
    }
  }

  useEffect(() => {
    const id = setInterval(check, 10_000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <Card className="max-w-md p-8 text-center">
        <p className="text-4xl">⏳</p>
        <h1 className="mt-3 font-display text-xl font-extrabold text-ink">Awaiting approval</h1>
        <p className="mt-2 font-sans text-sm text-muted">
          Your email is verified. An administrator from your department still needs to approve your account before you
          can use the alumni network. This page opens automatically once that happens.
        </p>
        <div className="mt-6 flex justify-center gap-2.5">
          <Button onClick={check}>Check again</Button>
          <Button variant="secondary" onClick={() => logout.mutate(undefined, { onSettled: () => navigate('/login') })}>
            Log out
          </Button>
        </div>
      </Card>
    </div>
  );
}
