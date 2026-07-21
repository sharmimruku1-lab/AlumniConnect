import { useNavigate } from 'react-router-dom';
import { Avatar } from '@/components/ui';
import { useDisplayProfile } from '@/features/profile/profileApi';
import { useAppStore } from '@/stores/useAppStore';

const NAV_ICONS = ['🏠', '👥', '💬', '🔔'];

/**
 * Sticky top bar: brand, search (hidden below `nav` breakpoint), quick nav
 * icons, role switcher, and the current user's avatar.
 *
 * The role switcher is a prototype convenience for demoing both alumni and
 * admin views without separate accounts — see
 * AlumniConnect_Architecture_v1.0.md §8.3 for how real RBAC replaces it.
 */
export function TopBar() {
  const navigate = useNavigate();
  const role = useAppStore((s) => s.role);
  const toggleRole = useAppStore((s) => s.toggleRole);
  const profile = useDisplayProfile();

  function handleToggleRole() {
    toggleRole();
    navigate(role === 'alumni' ? '/app/admin' : '/app/feed');
  }

  return (
    <header className="sticky top-0 z-20 flex h-[60px] items-center gap-4 border-b border-line bg-surface px-5">
      <div className="flex min-w-[170px] items-center gap-2.5">
        <div className="flex h-[34px] w-[34px] items-center justify-center rounded-[9px] bg-primary font-display text-[15px] font-extrabold text-white">
          D
        </div>
        <span className="font-display text-base font-extrabold text-ink">AlumniConnect</span>
      </div>

      <div className="hidden max-w-[420px] flex-1 items-center gap-2 rounded-[22px] bg-canvas px-3.5 py-2.5 nav:flex">
        <span className="text-sm text-muted" aria-hidden>
          ⌕
        </span>
        <input
          placeholder="Search alumni, companies, skills..."
          aria-label="Search alumni, companies, skills"
          className="w-full border-none bg-transparent font-sans text-sm font-medium text-ink outline-none placeholder:text-muted"
        />
      </div>

      <div className="flex-1" />

      <nav className="flex items-center gap-1.5" aria-label="Quick navigation">
        {NAV_ICONS.map((icon, i) => (
          <button
            key={i}
            type="button"
            onClick={() => navigate('/app/feed')}
            className="flex min-w-[56px] flex-col items-center gap-0.5 rounded-[9px] px-3.5 py-2 text-[17px] hover:bg-canvas"
          >
            {icon}
          </button>
        ))}
      </nav>

      <div className="h-[26px] w-px bg-line" />

      <button
        type="button"
        onClick={handleToggleRole}
        className="whitespace-nowrap rounded-full bg-primary-tint px-3 py-2 font-display text-xs font-bold text-primary"
      >
        Viewing as: {role === 'alumni' ? 'Alumni' : 'Admin'} ⇄
      </button>

      <button type="button" onClick={() => navigate('/app/profile')} aria-label="Go to my profile">
        <Avatar src={profile.avatar} alt="" size={36} />
      </button>
    </header>
  );
}
