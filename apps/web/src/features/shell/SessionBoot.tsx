import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { apiRequest } from '@/lib/apiClient';
import { useAuthStore } from '@/stores/useAuthStore';

interface MeResponse {
  data: { id: string; email: string; role: string; status: string };
}

/**
 * On app boot, attempts one silent session restore via the httpOnly refresh
 * cookie (which survives a page refresh even though the access token in
 * memory does not — architecture §8.1). Renders nothing until that check
 * resolves, so routes never flash a logged-out state for an already-logged-in
 * user.
 */
export function SessionBoot({ children }: { children: ReactNode }) {
  const status = useAuthStore((s) => s.status);
  const setSession = useAuthStore((s) => s.setSession);
  const clearSession = useAuthStore((s) => s.clearSession);
  const setAccessToken = useAuthStore((s) => s.setAccessToken);

  useEffect(() => {
    let cancelled = false;

    async function restore() {
      try {
        const refreshRes = await apiRequest<{ data: { accessToken: string } }>('/auth/refresh', {
          method: 'POST',
        });
        if (cancelled) return;
        setAccessToken(refreshRes.data.accessToken);

        const me = await apiRequest<MeResponse>('/me');
        if (cancelled) return;
        setSession(
          { id: me.data.id, email: me.data.email, role: me.data.role as never, status: me.data.status as never },
          refreshRes.data.accessToken,
        );
      } catch {
        if (!cancelled) clearSession();
      }
    }

    restore();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (status === 'checking') return null;
  return <>{children}</>;
}
