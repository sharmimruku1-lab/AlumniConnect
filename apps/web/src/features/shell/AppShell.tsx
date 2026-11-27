import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { TopBar } from './TopBar';
import { Sidebar } from './Sidebar';
import { RightRail } from './RightRail';
import { MobileTabBar } from './MobileTabBar';
import { PendingApprovalScreen } from './PendingApprovalScreen';
import { ForceChangePasswordScreen } from './ForceChangePasswordScreen';
import { isAdminRole } from '@/lib/roles';
import { useAuthStore } from '@/stores/useAuthStore';

/**
 * Authenticated layout: glass top bar, left nav (desktop) or floating tab bar
 * (phone), routed content, and — for members on wide screens — a right rail.
 */
export function AppShell() {
  const user = useAuthStore((s) => s.user);
  const { pathname } = useLocation();
  // Logged-out visitors (or a session that was just cleared) go to the login page, never an empty shell.
  if (!user) return <Navigate to="/login" replace />;
  // Gates render INSTEAD of the shell so no feature query fires (and 403s) for a gated account.
  if (user.mustChangePassword) return <ForceChangePasswordScreen />;
  if (!user.approved) return <PendingApprovalScreen />;

  const isAdmin = isAdminRole(user.role);

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar />

      <div className="mx-auto flex w-full max-w-shell items-start gap-6 px-4 pb-28 pt-5 app:px-6 app:pb-10 app:pt-6">
        <Sidebar />

        <div className="flex w-full min-w-0 flex-1 items-start gap-6">
          {/* Keyed by path so each page gently fades up when you navigate to it. */}
          <main key={pathname} className="flex w-full min-w-0 flex-1 animate-fade-up flex-col gap-4">
            <Outlet />
          </main>

          {!isAdmin && <RightRail />}
        </div>
      </div>

      <MobileTabBar />
    </div>
  );
}
