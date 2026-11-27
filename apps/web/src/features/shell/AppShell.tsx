import { Navigate, Outlet } from 'react-router-dom';
import { TopBar } from './TopBar';
import { Sidebar } from './Sidebar';
import { RightRail } from './RightRail';
import { PendingApprovalScreen } from './PendingApprovalScreen';
import { ForceChangePasswordScreen } from './ForceChangePasswordScreen';
import { isAdminRole } from '@/lib/roles';
import { useAuthStore } from '@/stores/useAuthStore';

/**
 * Authenticated layout: sticky top bar, left nav, routed content, right rail.
 * Stacks to a single column below the `app` breakpoint (860px).
 */
export function AppShell() {
  const user = useAuthStore((s) => s.user);
  // Logged-out visitors (or a session that was just cleared) go to the login page, never an empty shell.
  if (!user) return <Navigate to="/login" replace />;
  // Gates render INSTEAD of the shell so no feature query fires (and 403s) for a gated account.
  if (user?.mustChangePassword) return <ForceChangePasswordScreen />;
  if (user && !user.approved) return <PendingApprovalScreen />;

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar />

      <div className="mx-auto flex w-full max-w-shell flex-col items-start gap-5 p-5 app:flex-row">
        <Sidebar />

        <div className="flex w-full min-w-0 flex-1 items-start gap-5">
          <main className="flex w-full min-w-0 flex-1 flex-col gap-4">
            <Outlet />
          </main>

          {!isAdminRole(user.role) && <RightRail />}
        </div>
      </div>
    </div>
  );
}
