import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { isAdminRole } from '@/lib/roles';
import { useAuthStore } from '@/stores/useAuthStore';

/**
 * Client-side convenience guard: hides the admin screen from non-admin
 * roles. The real authorization is server-enforced RBAC with department
 * scope (AlumniConnect_Architecture_v1.0.md §8.3, apps/api's requireRole +
 * adminScope) — every /admin request is re-checked there regardless of
 * what this guard does.
 */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const role = useAuthStore((s) => s.user?.role);
  if (!isAdminRole(role)) return <Navigate to="/app/feed" replace />;
  return <>{children}</>;
}
