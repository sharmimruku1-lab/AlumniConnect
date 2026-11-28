import {
  IconBriefcase,
  IconBuildingCommunity,
  IconCalendarEvent,
  IconHistory,
  IconHome,
  IconLayoutDashboard,
  IconMessageCircle,
  IconNews,
  IconSettings,
  IconShieldCheck,
  IconShieldStar,
  IconSchool,
  IconFlag,
  IconUser,
  IconUserCheck,
  IconUsers,
  type Icon,
} from '@tabler/icons-react';

export interface NavItem {
  to: string;
  label: string;
  icon: Icon;
  /** Which badge (if any) this item shows. */
  badge?: 'requests' | 'approvals' | 'moderation' | 'reports';
}

export const MEMBER_NAV: NavItem[] = [
  { to: '/app/feed', label: 'Home', icon: IconHome },
  { to: '/app/network', label: 'Network', icon: IconUsers, badge: 'requests' },
  { to: '/app/messages', label: 'Messages', icon: IconMessageCircle },
  { to: '/app/jobs', label: 'Jobs', icon: IconBriefcase },
  { to: '/app/events', label: 'Events', icon: IconCalendarEvent },
];

/** Shown to members who moderate a batch, after the main items. */
export const MODERATOR_NAV: NavItem = { to: '/app/moderate', label: 'Moderation', icon: IconShieldStar, badge: 'moderation' };

export const MEMBER_SECONDARY_NAV: NavItem[] = [
  { to: '/app/profile', label: 'Your profile', icon: IconUser },
  { to: '/app/settings', label: 'Settings', icon: IconSettings },
];

/** Admin sections are tabs of /app/admin, addressed with ?tab= so the sidebar can link to them. */
export type DeptAdminTab = 'overview' | 'approvals' | 'people' | 'batches' | 'reports' | 'content';
export type SuperAdminTab = 'overview' | 'departments' | 'admins' | 'activity';

export const DEPT_ADMIN_NAV: (NavItem & { tab: DeptAdminTab })[] = [
  { tab: 'overview', to: '/app/admin?tab=overview', label: 'Overview', icon: IconLayoutDashboard },
  { tab: 'approvals', to: '/app/admin?tab=approvals', label: 'Approvals', icon: IconUserCheck, badge: 'approvals' },
  { tab: 'people', to: '/app/admin?tab=people', label: 'People', icon: IconUsers },
  { tab: 'batches', to: '/app/admin?tab=batches', label: 'Batches', icon: IconSchool },
  { tab: 'reports', to: '/app/admin?tab=reports', label: 'Reports', icon: IconFlag, badge: 'reports' },
  { tab: 'content', to: '/app/admin?tab=content', label: 'Content', icon: IconNews },
];

export const SUPER_ADMIN_NAV: (NavItem & { tab: SuperAdminTab })[] = [
  { tab: 'overview', to: '/app/admin?tab=overview', label: 'Overview', icon: IconLayoutDashboard },
  { tab: 'departments', to: '/app/admin?tab=departments', label: 'Departments', icon: IconBuildingCommunity },
  { tab: 'admins', to: '/app/admin?tab=admins', label: 'Administrators', icon: IconShieldCheck },
  { tab: 'activity', to: '/app/admin?tab=activity', label: 'Activity', icon: IconHistory },
];

export const ADMIN_SECONDARY_NAV: NavItem[] = [{ to: '/app/settings', label: 'Account', icon: IconSettings }];
