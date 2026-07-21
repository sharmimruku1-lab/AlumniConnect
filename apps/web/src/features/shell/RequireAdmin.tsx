import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAppStore } from '@/stores/useAppStore';

/**
 * Prototype-level guard: hides the admin screen from the alumni role.
 * Real authorization is server-enforced RBAC with department scope
 * (AlumniConnect_Architecture_v1.0.md §8.3) — this only prevents the
 * client from rendering a screen the current demo role shouldn't see.
 */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const role = useAppStore((s) => s.role);
  if (role !== 'admin') return <Navigate to="/app/feed" replace />;
  return <>{children}</>;
}
