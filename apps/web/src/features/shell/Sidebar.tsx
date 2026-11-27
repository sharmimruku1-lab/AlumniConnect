import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { useDisplayProfile } from '@/features/profile/profileApi';
import { isAdminRole } from '@/lib/roles';
import { useAuthStore } from '@/stores/useAuthStore';

interface NavItem {
  to: string;
  icon: string;
  label: string;
}

/**
 * Left nav. Below the `app` breakpoint (860px) it collapses to an
 * icon-only horizontal strip, matching the prototype's `isNarrow` layout.
 */
export function Sidebar() {
  const role = useAuthStore((s) => s.user?.role);
  const isAdmin = isAdminRole(role);
  const profile = useDisplayProfile();

  const items: NavItem[] = isAdmin
    ? [
        { to: '/app/admin', icon: '📊', label: 'Admin Dashboard' },
        { to: '/app/settings', icon: '⚙️', label: 'Account' },
      ]
    : [
    { to: '/app/feed', icon: '🏠', label: 'Feed' },
    { to: '/app/profile', icon: '👤', label: 'My Profile' },
    { to: '/app/network', icon: '🤝', label: 'Network' },
    { to: '/app/messages', icon: '💬', label: 'Messages' },
    { to: '/app/jobs', icon: '💼', label: 'Jobs' },
    { to: '/app/events', icon: '📅', label: 'Events' },
  ];

  return (
    <aside className="flex w-full shrink-0 flex-row gap-1 overflow-auto app:sticky app:top-20 app:w-[260px] app:flex-col">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/app/profile'} // /app/profile/:id is someone else's profile, not "My Profile"
          className={({ isActive }) =>
            cn(
              'flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-[10px] px-3.5 py-[11px] font-display text-sm font-bold',
              isActive ? 'bg-primary-tint text-primary' : 'text-ink hover:bg-canvas',
            )
          }
        >
          <span className="text-lg">{item.icon}</span>
          <span className="hidden app:inline">{item.label}</span>
        </NavLink>
      ))}

      {!isAdmin && <div className="hidden app:my-2.5 app:block app:h-px app:bg-line" />}

      {!isAdmin && (
      <div className="hidden rounded-xl border border-line bg-surface p-3.5 app:block">
        <p className="mb-2 font-display text-[13px] font-bold text-ink">Your community</p>
        <div className="space-y-1 font-sans text-[12.5px] font-medium leading-relaxed text-muted">
          <div>🎓 {profile.department} Dept.</div>
          <div>📅 Batch of {profile.gradYear}</div>
        </div>
      </div>
      )}
    </aside>
  );
}
