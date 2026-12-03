import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { IconCalendarEvent, IconLogout, IconPlus, IconSearch, IconSettings, IconShieldStar, IconUser } from '@tabler/icons-react';
import { Avatar } from '@/components/ui';
import { useDisplayProfile } from '@/features/profile/profileApi';
import { useLogoutMutation } from '@/features/auth/authApi';
import { NotificationsBell } from '@/features/notifications/NotificationsBell';
import { isAdminRole } from '@/lib/roles';
import { useAuthStore } from '@/stores/useAuthStore';

export function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-[12px] bg-primary font-display text-[15px] font-extrabold text-white"
      aria-hidden
    >
      D
    </div>
  );
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * Sticky glass top bar: brand, search (⌘K / Ctrl+K focuses it from anywhere),
 * a Create button, notifications and the account menu. Admins get a quieter
 * bar — no member search or create, since admin accounts are admin-only.
 */
export function TopBar() {
  const navigate = useNavigate();
  const role = useAuthStore((s) => s.user?.role);
  const isAdmin = isAdminRole(role);
  const profile = useDisplayProfile();
  const moderates = profile.moderates;
  const logoutMutation = useLogoutMutation();

  const [menuOpen, setMenuOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  // ⌘K / Ctrl+K jumps to search from anywhere in the member app.
  useEffect(() => {
    if (isAdmin) return;
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (searchRef.current && searchRef.current.offsetParent !== null) searchRef.current.focus();
        else navigate('/app/search');
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isAdmin, navigate]);

  function handleLogout() {
    setMenuOpen(false);
    logoutMutation.mutate(undefined, { onSettled: () => navigate('/login') });
  }

  const menuItem =
    'flex w-full cursor-pointer items-center gap-2.5 rounded-xl border-none bg-transparent px-3 py-2.5 text-left font-sans text-sm font-medium text-ink hover:bg-primary-tint/70';

  return (
    <header className={`glass sticky z-30 rounded-none border-x-0 border-t-0 ${import.meta.env.VITE_PREVIEW === 'true' ? 'top-11' : 'top-0'}`}>
      <div className="mx-auto flex h-[64px] max-w-shell items-center gap-3 px-4 app:px-6">
        <Link to={isAdmin ? '/app/admin' : '/app/feed'} className="flex min-w-0 items-center gap-2.5 no-underline hover:no-underline">
          <BrandMark />
          <div className="hidden leading-tight nav:block">
            <p className="font-display text-[15px] font-extrabold text-ink">AlumniConnect</p>
            <p className="font-sans text-[11.5px] font-medium text-muted">{isAdmin ? 'Admin workspace' : 'DIU alumni network'}</p>
          </div>
        </Link>

        {!isAdmin ? (
          <>
            <div className="mx-auto hidden w-full max-w-[460px] items-center gap-2.5 rounded-[14px] border border-primary-tint bg-white/75 px-3.5 py-2.5 transition focus-within:border-primary-light focus-within:bg-white focus-within:ring-4 focus-within:ring-primary/10 nav:flex">
              <IconSearch size={18} stroke={1.8} className="shrink-0 text-faint" aria-hidden />
              <input
                ref={searchRef}
                placeholder="Search people, companies, skills"
                aria-label="Search people, companies, skills"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') navigate(`/app/search?q=${encodeURIComponent(searchText.trim())}`);
                }}
                className="w-full border-none bg-transparent font-sans text-sm font-medium text-ink outline-none placeholder:text-faint focus:ring-0 focus-visible:ring-0"
              />
              <kbd className="hidden shrink-0 rounded-md border border-primary-tint bg-white px-1.5 font-sans text-[11px] font-semibold text-muted app:block">
                {isMac ? '⌘K' : 'Ctrl K'}
              </kbd>
            </div>
            <div className="flex-1 nav:hidden" />

            <button
              type="button"
              onClick={() => navigate('/app/search')}
              aria-label="Search"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/80 bg-white/60 text-ink nav:hidden"
            >
              <IconSearch size={20} stroke={1.8} aria-hidden />
            </button>
            <Link
              to="/app/feed?compose=1"
              className="btn-primary hidden items-center gap-1.5 rounded-xl px-4 py-2 font-display text-[13px] font-bold no-underline hover:no-underline app:inline-flex"
            >
              <IconPlus size={16} stroke={2.2} aria-hidden />
              Create
            </Link>
            <NotificationsBell />
          </>
        ) : (
          <div className="flex-1" />
        )}

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="Account menu"
            className="flex cursor-pointer items-center rounded-full border-none bg-transparent p-0.5"
          >
            {profile.avatar ? <Avatar src={profile.avatar} alt="" size={38} /> : <span className="h-[38px] w-[38px] rounded-full bg-primary-tint" />}
          </button>

          {menuOpen && (
            <div role="menu" className="glass-strong absolute right-0 top-[50px] w-56 origin-top-right animate-scale-in rounded-[18px] p-1.5">
              {profile.name && (
                <div className="px-3 pb-2 pt-1.5">
                  <p className="truncate font-display text-[13.5px] font-bold text-ink">{profile.name}</p>
                  {!isAdmin && profile.department && (
                    <p className="truncate font-sans text-xs font-medium text-muted">
                      {profile.department} · {profile.batch ?? `Class of ${profile.gradYear}`}
                    </p>
                  )}
                </div>
              )}
              {!isAdmin && (
                <button type="button" role="menuitem" className={menuItem} onClick={() => { setMenuOpen(false); navigate('/app/profile'); }}>
                  <IconUser size={18} stroke={1.8} className="text-muted" aria-hidden />
                  Your profile
                </button>
              )}
              {!isAdmin && (
                // Phones: Events isn't in the bottom tab bar, so it lives here too.
                <button type="button" role="menuitem" className={`${menuItem} app:hidden`} onClick={() => { setMenuOpen(false); navigate('/app/events'); }}>
                  <IconCalendarEvent size={18} stroke={1.8} className="text-muted" aria-hidden />
                  Events
                </button>
              )}
              {!isAdmin && moderates.length > 0 && (
                <button type="button" role="menuitem" className={menuItem} onClick={() => { setMenuOpen(false); navigate('/app/moderate'); }}>
                  <IconShieldStar size={18} stroke={1.8} className="text-muted" aria-hidden />
                  Moderation
                </button>
              )}
              <button type="button" role="menuitem" className={menuItem} onClick={() => { setMenuOpen(false); navigate('/app/settings'); }}>
                <IconSettings size={18} stroke={1.8} className="text-muted" aria-hidden />
                Account settings
              </button>
              <div className="mx-2 my-1 h-px bg-line" />
              <button type="button" role="menuitem" onClick={handleLogout} disabled={logoutMutation.isPending} className={`${menuItem} text-danger hover:bg-danger-tint`}>
                <IconLogout size={18} stroke={1.8} aria-hidden />
                {logoutMutation.isPending ? 'Logging out…' : 'Log out'}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
