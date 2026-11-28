import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconHourglassHigh } from '@tabler/icons-react';
import { Button, Card } from '@/components/ui';
import { BrandMark } from './TopBar';
import { apiRequest } from '@/lib/apiClient';
import { useAuthStore, type SessionUser } from '@/stores/useAuthStore';
import { useLogoutMutation } from '@/features/auth/authApi';
import { ChooseBatch } from '@/features/batches/ChooseBatch';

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
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 p-6">
      <div className="flex items-center gap-2.5">
        <BrandMark />
        <span className="font-display text-[16px] font-extrabold text-ink">AlumniConnect</span>
      </div>
      <Card strong className="max-w-md p-8 text-center">
        <span className="sky-tile mx-auto flex h-14 w-14 items-center justify-center rounded-2xl">
          <IconHourglassHigh size={28} stroke={1.6} aria-hidden />
        </span>
        <h1 className="mt-4 font-display text-[22px] font-extrabold text-ink">Waiting for approval</h1>
        <p className="mt-2 font-sans text-sm text-muted">
          Your email is verified. A moderator of your batch or your department admin still needs to approve your account
          before you can use the alumni network. We'll email you, and this page opens by itself once that happens.
        </p>
        <div className="mt-5">
          {/* Without a batch, only the department admin sees the request: choosing one lets classmates approve it. */}
          <ChooseBatch compact />
        </div>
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
