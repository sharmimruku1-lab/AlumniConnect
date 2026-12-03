import { AnimatedNumber } from '@/components/AnimatedNumber';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { useProfileCompletion } from '@/features/profile/useProfileCompletion';
import { useAuthStore } from '@/stores/useAuthStore';
import {
  ADMIN_SECONDARY_NAV,
  DEPT_ADMIN_NAV,
  MEMBER_NAV,
  MEMBER_SECONDARY_NAV,
  MODERATOR_NAV,
  SUPER_ADMIN_NAV,
  type NavItem,
} from './navItems';
import { useNavBadges } from './useNavBadges';

const itemBase =
  'flex items-center gap-3 rounded-[14px] px-3.5 py-[10px] font-display text-[14px] font-semibold no-underline transition-all duration-200 ease-out hover:no-underline active:scale-[0.98]';
const itemIdle = 'border border-transparent text-ink/80 hover:bg-white/60 hover:text-ink';
const itemActive = 'border border-white/90 bg-white/90 text-primary-deep shadow-glass';

function Badge({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="ml-auto animate-pop rounded-full bg-primary px-2 py-px font-sans text-[11px] font-bold text-white">{n > 99 ? '99+' : <AnimatedNumber value={n} />}</span>
  );
}

function RouteItem({ item, count }: { item: NavItem; count: number }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.to === '/app/profile'} // /app/profile/:id is someone else's profile
      className={({ isActive }) => cn(itemBase, isActive ? itemActive : itemIdle)}
    >
      <Icon size={20} stroke={1.8} aria-hidden />
      {item.label}
      <Badge n={count} />
    </NavLink>
  );
}

/** Admin sections are tabs of /app/admin (?tab=…), so "active" is decided by the query string. */
function TabItem({ item, active, count }: { item: NavItem; active: boolean; count: number }) {
  const Icon = item.icon;
  return (
    <Link to={item.to} aria-current={active ? 'page' : undefined} className={cn(itemBase, active ? itemActive : itemIdle)}>
      <Icon size={20} stroke={1.8} aria-hidden />
      {item.label}
      <Badge n={count} />
    </Link>
  );
}

function ProfileCompletionCard() {
  const { percent, next } = useProfileCompletion();
  if (!next) return null; // complete — nothing to nag about
  return (
    <div className="glass-card lift mt-3 rounded-[18px] p-4">
      <p className="font-display text-[13px] font-bold text-ink">Profile <AnimatedNumber value={percent} suffix="%" /> complete</p>
      <div className="my-2.5 h-1.5 overflow-hidden rounded-full bg-primary-tint">
        <div className="h-full origin-left animate-grow-x rounded-full bg-gradient-to-r from-primary-light to-primary" style={{ width: `${percent}%` }} />
      </div>
      <p className="font-sans text-[12px] font-medium leading-snug text-muted">{next.hint}</p>
      <Link to="/app/profile" className="mt-2 inline-block font-display text-[12.5px] font-bold">
        {next.action} →
      </Link>
    </div>
  );
}

/**
 * Left navigation (desktop, ≥860px). Members get the app sections; admins get
 * their workspace sections. Phones use MobileTabBar instead.
 */
export function Sidebar() {
  const role = useAuthStore((s) => s.user?.role);
  const department = useAuthStore((s) => s.user?.managedDepartment);
  const badges = useNavBadges();
  const location = useLocation();

  const isDeptAdmin = role === 'DEPT_ADMIN';
  const isSuperAdmin = role === 'SUPER_ADMIN';
  const countFor = (item: NavItem) => (item.badge ? badges[item.badge] : 0);

  if (isDeptAdmin || isSuperAdmin) {
    const items = isDeptAdmin ? DEPT_ADMIN_NAV : SUPER_ADMIN_NAV;
    const onAdmin = location.pathname === '/app/admin';
    const tab = new URLSearchParams(location.search).get('tab') ?? 'overview';
    return (
      <aside className={`sticky hidden w-[240px] shrink-0 flex-col gap-1 app:flex ${import.meta.env.VITE_PREVIEW === 'true' ? 'top-[128px]' : 'top-[84px]'}`} aria-label="Admin navigation">
        <div className="mb-3 rounded-[18px] border border-white/90 bg-gradient-to-br from-primary-tint/90 to-white/70 p-3.5">
          <p className="font-sans text-[11.5px] font-medium text-muted">{isDeptAdmin ? 'You manage' : 'Super admin'}</p>
          <p className="font-display text-[14px] font-extrabold text-ink">{isDeptAdmin ? department ?? 'No department' : 'Whole university'}</p>
        </div>
        {items.map((item) => (
          <TabItem key={item.to} item={item} active={onAdmin && tab === item.tab} count={countFor(item)} />
        ))}
        <div className="mx-2 my-2.5 h-px bg-line" />
        {ADMIN_SECONDARY_NAV.map((item) => (
          <RouteItem key={item.to} item={item} count={0} />
        ))}
      </aside>
    );
  }

  return (
    <aside className={`sticky hidden w-[230px] shrink-0 flex-col gap-1 app:flex ${import.meta.env.VITE_PREVIEW === 'true' ? 'top-[128px]' : 'top-[84px]'}`} aria-label="Main navigation">
      {MEMBER_NAV.map((item) => (
        <RouteItem key={item.to} item={item} count={countFor(item)} />
      ))}
      {badges.isModerator && <RouteItem item={MODERATOR_NAV} count={badges.moderation} />}
      <div className="mx-2 my-2.5 h-px bg-line" />
      {MEMBER_SECONDARY_NAV.map((item) => (
        <RouteItem key={item.to} item={item} count={0} />
      ))}
      <ProfileCompletionCard />
    </aside>
  );
}
