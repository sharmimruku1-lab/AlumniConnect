import { Outlet } from 'react-router-dom';
import { TopBar } from './TopBar';
import { Sidebar } from './Sidebar';
import { RightRail } from './RightRail';

/**
 * Authenticated layout: sticky top bar, left nav, routed content, right rail.
 * Stacks to a single column below the `app` breakpoint (860px).
 */
export function AppShell() {
  return (
    <div className="flex min-h-screen flex-col">
      <TopBar />

      <div className="mx-auto flex w-full max-w-shell flex-col items-start gap-5 p-5 app:flex-row">
        <Sidebar />

        <div className="flex w-full min-w-0 flex-1 items-start gap-5">
          <main className="flex w-full min-w-0 flex-1 flex-col gap-4">
            <Outlet />
          </main>

          <RightRail />
        </div>
      </div>
    </div>
  );
}
