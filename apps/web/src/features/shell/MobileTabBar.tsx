import { AnimatedNumber } from '@/components/AnimatedNumber';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { IconPlus } from '@tabler/icons-react';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/stores/useAuthStore';
import { DEPT_ADMIN_NAV, MEMBER_NAV, SUPER_ADMIN_NAV, type NavItem } from './navItems';
import { useNavBadges } from './useNavBadges';

function Dot({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="absolute -right-1.5 -top-1 flex animate-pop h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 font-sans text-[10px] font-bold text-white ring-2 ring-white">
      {n > 9 ? '9+' : <AnimatedNumber value={n} />}
    </span>
  );
}

const tabClass = (active: boolean) =>
  cn(
    'flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1 font-sans text-[10.5px] font-semibold no-underline hover:no-underline',
    'transition-colors duration-200 active:scale-95',
    active ? 'text-primary-dark' : 'text-muted',
  );

/**
 * Phone navigation (<860px): a floating glass tab bar. Members get Home,
 * Network, a central "+" (new post), Messages and Jobs; admins get their
 * workspace sections.
 */
export function MobileTabBar() {
  const role = useAuthStore((s) => s.user?.role);
  const badges = useNavBadges();
  const location = useLocation();
  const countFor = (item: NavItem) => (item.badge ? badges[item.badge] : 0);

  let content;
  if (role === 'DEPT_ADMIN' || role === 'SUPER_ADMIN') {
    // Phones have room for four: the department admin's overview and content stay one tap away in the section tabs.
    const items = role === 'DEPT_ADMIN' ? DEPT_ADMIN_NAV.filter((i) => i.tab !== 'overview' && i.tab !== 'content') : SUPER_ADMIN_NAV;
    const tab = new URLSearchParams(location.search).get('tab') ?? 'overview';
    content = items.map((item) => {
      const Icon = item.icon;
      const active = location.pathname === '/app/admin' && tab === item.tab;
      return (
        <Link key={item.to} to={item.to} className={tabClass(active)} aria-current={active ? 'page' : undefined}>
          <span className="relative">
            <Icon size={22} stroke={1.8} aria-hidden />
            <Dot n={countFor(item)} />
          </span>
          {item.label}
        </Link>
      );
    });
  } else {
    const [home, network, messages, jobs] = [MEMBER_NAV[0]!, MEMBER_NAV[1]!, MEMBER_NAV[2]!, MEMBER_NAV[3]!];
    const tabItem = (item: NavItem) => {
      const Icon = item.icon;
      return (
        <NavLink key={item.to} to={item.to} className={({ isActive }) => tabClass(isActive)}>
          <span className="relative">
            <Icon size={22} stroke={1.8} aria-hidden />
            <Dot n={countFor(item)} />
          </span>
          {item.label}
        </NavLink>
      );
    };
    content = (
      <>
        {tabItem(home)}
        {tabItem(network)}
        <Link
          to="/app/feed?compose=1"
          aria-label="New post"
          className="btn-primary -mt-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl no-underline hover:no-underline"
        >
          <IconPlus size={24} stroke={2.2} aria-hidden />
        </Link>
        {tabItem(messages)}
        {tabItem(jobs)}
      </>
    );
  }

  return (
    <nav
      aria-label="Main navigation"
      className="glass fixed inset-x-3 bottom-3 z-30 flex animate-slide-up items-center gap-1 rounded-[24px] px-2 py-2 app:hidden"
      style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
    >
      {content}
    </nav>
  );
}
