import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { isAdminRole } from '@/lib/roles';
import { useAuthStore } from '@/stores/useAuthStore';

/** Member features (feed, network, jobs...) are not for admin accounts — the server refuses them too. */
export function RequireMember({ children }: { children: ReactNode }) {
  const role = useAuthStore((s) => s.user?.role);
  if (isAdminRole(role)) return <Navigate to="/app/admin" replace />;
  return <>{children}</>;
}

/** The /app landing route: admins go to their dashboard, members to the feed. */
export function HomeRedirect() {
  const role = useAuthStore((s) => s.user?.role);
  return <Navigate to={isAdminRole(role) ? 'admin' : 'feed'} replace />;
}
