import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { apiRequest, tryRefresh } from '@/lib/apiClient';
import { useAuthStore, type SessionUser } from '@/stores/useAuthStore';

interface MeResponse {
  data: SessionUser;
}

/**
 * On app boot, attempts one silent session restore via the httpOnly refresh
 * cookie (which survives a page refresh even though the access token in
 * memory does not — architecture §8.1). Renders nothing until that check
 * resolves, so routes never flash a logged-out state for an already-logged-in
 * user.
 *
 * Uses apiClient's shared, coalesced tryRefresh() rather than calling
 * POST /auth/refresh directly — React 18 StrictMode double-invokes this
 * effect in dev, and two independent refresh calls presenting the same
 * pre-rotation cookie would trip the backend's replay-detection against
 * itself. See the comment on tryRefresh() in apiClient.ts.
 */
export function SessionBoot({ children }: { children: ReactNode }) {
  const status = useAuthStore((s) => s.status);
  const setSession = useAuthStore((s) => s.setSession);
  const clearSession = useAuthStore((s) => s.clearSession);

  useEffect(() => {
    let cancelled = false;

    if (import.meta.env.VITE_PREVIEW === 'true') return;

    async function restore() {
      const refreshed = await tryRefresh();
      if (cancelled) return;
      if (!refreshed) {
        clearSession();
        return;
      }

      try {
        const me = await apiRequest<MeResponse>('/me');
        if (cancelled) return;
        const { id, email, role, status, approved, mustChangePassword, managedDepartment } = me.data;
        setSession(
          { id, email, role, status, approved, mustChangePassword, managedDepartment },
          useAuthStore.getState().accessToken!,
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
