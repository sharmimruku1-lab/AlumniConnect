import { AnimatedNumber } from '@/components/AnimatedNumber';
import { useSearchParams } from 'react-router-dom';
import {
  IconBriefcase,
  IconCalendarEvent,
  IconHourglass,
  IconBuildingCommunity,
  IconUserCheck,
  IconUsers,
  type Icon,
} from '@tabler/icons-react';
import { Button, Card, PageHeader, TabBar } from '@/components/ui';
import { useAuthStore } from '@/stores/useAuthStore';
import { DEPT_ADMIN_NAV, SUPER_ADMIN_NAV, type DeptAdminTab, type SuperAdminTab } from '@/features/shell/navItems';
import { ActivityPanel } from './ActivityPanel';
import { AdministratorsPanel } from './AdministratorsPanel';
import { ApprovalsInbox } from './ApprovalsInbox';
import { BatchesPanel } from './BatchesPanel';
import { ReportsPanel } from './ReportsPanel';
import { ContentPanel } from './ContentPanel';
import { DepartmentsPanel } from './DepartmentsPanel';
import { UsersPanel } from './UsersPanel';
import { useAdminStatsQuery, useVerificationQueueQuery } from './adminApi';

/**
 * Two different workspaces, because the roles are different jobs:
 *  - SUPER_ADMIN runs the university's structure: departments and their
 *    admins. They never see or approve individual users.
 *  - DEPT_ADMIN does all user-related work for their own department.
 * Sections are addressed with ?tab= so the sidebar and phone tab bar can link
 * straight to them. The server enforces every rule; these screens just don't
 * offer what would be refused.
 */
export function AdminScreen() {
  const role = useAuthStore((s) => s.user?.role);
  return role === 'SUPER_ADMIN' ? <SuperAdminWorkspace /> : <DepartmentAdminWorkspace />;
}

function useTab<T extends string>(allowed: readonly T[]): [T, (t: T) => void] {
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab') as T | null;
  const tab = raw && allowed.includes(raw) ? raw : allowed[0]!;
  return [tab, (t: T) => setParams({ tab: t })];
}

/** Section switcher for phones/tablets, where the sidebar is hidden (the tab bar also links here). */
function MobileSections<T extends string>({ items, tab, onChange }: { items: { tab: T; label: string; icon: Icon }[]; tab: T; onChange: (t: T) => void }) {
  return (
    <div className="app:hidden">
      <TabBar label="Admin sections" active={tab} onChange={onChange} tabs={items.map((i) => ({ id: i.tab, label: i.label, icon: i.icon }))} />
    </div>
  );
}

function StatCard({ label, value, icon: Icon, tone = 'blue', hint }: { label: string; value: number | string; icon: Icon; tone?: 'blue' | 'amber'; hint?: string }) {
  return (
    <Card interactive className="flex items-start justify-between gap-3 p-[18px]">
      <div className="min-w-0">
        <p className="font-sans text-[12.5px] font-medium text-muted">{label}</p>
        <p className="mt-1 font-display text-[28px] font-extrabold leading-none text-ink">{typeof value === 'number' ? <AnimatedNumber value={value} /> : value}</p>
        {hint && <p className="mt-1.5 font-sans text-[12px] font-medium text-faint">{hint}</p>}
      </div>
      <span className={tone === 'amber' ? 'flex h-10 w-10 items-center justify-center rounded-2xl bg-warn-tint text-warn' : 'sky-tile flex h-10 w-10 items-center justify-center rounded-2xl'}>
        <Icon size={20} stroke={1.8} aria-hidden />
      </span>
    </Card>
  );
}

function StatCards({ waiting }: { waiting?: number }) {
  const { data: stats } = useAdminStatsQuery();
  if (!stats) return <div className="h-[106px]" />;
  return (
    <div className="stagger grid grid-cols-2 gap-3.5 lg:grid-cols-4">
      <StatCard label="Members" value={stats.totalAlumni} icon={IconUsers} />
      {waiting !== undefined ? (
        <StatCard label="Waiting for approval" value={waiting} icon={IconHourglass} tone={waiting > 0 ? 'amber' : 'blue'} hint={waiting > 0 ? 'Review them in Approvals' : 'All caught up'} />
      ) : (
        <StatCard label="Active members" value={stats.activeUsers} icon={IconUserCheck} />
      )}
      <StatCard label="Job posts" value={stats.jobPosts} icon={IconBriefcase} />
      <StatCard label="Upcoming events" value={stats.upcomingEvents} icon={IconCalendarEvent} />
    </div>
  );
}

/* ----------------------------------------------------------- Department admin */

const DEPT_TABS = DEPT_ADMIN_NAV.map((i) => i.tab) as DeptAdminTab[];

function DepartmentAdminWorkspace() {
  const department = useAuthStore((s) => s.user?.managedDepartment);
  const [tab, setTab] = useTab<DeptAdminTab>(DEPT_TABS);
  const { data: pending = [] } = useVerificationQueueQuery(!!department);

  // Invited but not yet given a department: nothing to manage yet (the server would refuse it all).
  if (!department) {
    return (
      <Card strong className="mx-auto mt-6 flex max-w-lg animate-fade-up flex-col items-center gap-3 p-8 text-center">
        <span className="sky-tile flex h-14 w-14 animate-float items-center justify-center rounded-2xl">
          <IconBuildingCommunity size={28} stroke={1.6} aria-hidden />
        </span>
        <h1 className="font-display text-[22px] font-extrabold text-ink">You're not assigned to a department yet</h1>
        <p className="font-sans text-[14px] text-muted">
          A super admin will assign you to a department. You'll get an email when they do — then sign out and back in to start
          approving and managing its people.
        </p>
      </Card>
    );
  }

  const titles: Record<DeptAdminTab, { title: string; subtitle: string }> = {
    overview: { title: `${department ?? ''} department`, subtitle: 'You approve and manage the people in your department, and can see what they post.' },
    approvals: {
      title: 'Approvals',
      subtitle: pending.length === 0 ? 'Nobody is waiting right now.' : `${pending.length} ${pending.length === 1 ? 'person is' : 'people are'} waiting for you.`,
    },
    people: { title: 'People', subtitle: 'Everyone in your department: search, review, place in a batch, suspend or reactivate.' },
    batches: { title: 'Batches', subtitle: 'Your department\'s batches and the members who moderate them.' },
    reports: { title: 'Reports', subtitle: 'Reported posts from your department feed and all its batch feeds.' },
    content: { title: 'Content', subtitle: 'What your students post, read-only. Private messages are never shown.' },
  };

  return (
    <>
      <MobileSections items={DEPT_ADMIN_NAV} tab={tab} onChange={setTab} />
      <div key={tab} className="flex animate-fade-up flex-col gap-4">
      <PageHeader title={titles[tab].title} subtitle={titles[tab].subtitle} />

      {tab === 'overview' && (
        <>
          <StatCards waiting={pending.length} />
          <Card className="flex flex-wrap items-center gap-4 p-5">
            <span className="sky-tile flex h-12 w-12 items-center justify-center rounded-2xl">
              <IconUserCheck size={24} stroke={1.7} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[15px] font-extrabold text-ink">
                {pending.length === 0 ? 'No one is waiting for approval' : `${pending.length} ${pending.length === 1 ? 'person is' : 'people are'} waiting for approval`}
              </p>
              <p className="font-sans text-[13px] font-medium text-muted">New members can't use the network until you approve them. They get an email as soon as you decide.</p>
            </div>
            <Button onClick={() => setTab('approvals')} variant={pending.length > 0 ? 'primary' : 'secondary'}>
              Open approvals
            </Button>
          </Card>
        </>
      )}
      {tab === 'approvals' && <ApprovalsInbox />}
      {tab === 'people' && <UsersPanel />}
      {tab === 'batches' && <BatchesPanel />}
      {tab === 'reports' && <ReportsPanel />}
      {tab === 'content' && <ContentPanel />}
      </div>
    </>
  );
}

/* ---------------------------------------------------------------- Super admin */

const SUPER_TABS = SUPER_ADMIN_NAV.map((i) => i.tab) as SuperAdminTab[];

function SuperAdminWorkspace() {
  const [tab, setTab] = useTab<SuperAdminTab>(SUPER_TABS);
  const titles: Record<SuperAdminTab, { title: string; subtitle: string }> = {
    overview: { title: 'University administration', subtitle: 'You set up departments and their admins. Approving and managing people is done by each department’s admins.' },
    departments: { title: 'Departments', subtitle: 'Every department needs at least one active admin to approve its applicants.' },
    admins: { title: 'Administrators', subtitle: 'Department admins are invited by email and choose their own password.' },
    activity: { title: 'Activity', subtitle: 'The latest admin actions across the university.' },
  };

  return (
    <>
      <MobileSections items={SUPER_ADMIN_NAV} tab={tab} onChange={setTab} />
      <div key={tab} className="flex animate-fade-up flex-col gap-4">
      <PageHeader title={titles[tab].title} subtitle={titles[tab].subtitle} />
      {tab === 'overview' && (
        <>
          <StatCards />
          <Card className="flex flex-wrap items-center gap-3 p-5">
            <p className="min-w-0 flex-1 font-sans text-[13.5px] font-medium text-muted">Set up a department and invite its admin, or add cover to an existing department.</p>
            <Button variant="secondary" onClick={() => setTab('admins')}>Manage administrators</Button>
            <Button onClick={() => setTab('departments')}>Manage departments</Button>
          </Card>
        </>
      )}
      {tab === 'departments' && <DepartmentsPanel />}
      {tab === 'admins' && <AdministratorsPanel />}
      {tab === 'activity' && <ActivityPanel />}
      </div>
    </>
  );
}
