import { useState } from 'react';
import { PersonLink } from '@/components/PersonLink';
import { Avatar, Button, Card, CardTitle, EmptyState, TabBar } from '@/components/ui';
import { useAuthStore } from '@/stores/useAuthStore';
import { ActivityPanel } from './ActivityPanel';
import { AdministratorsPanel } from './AdministratorsPanel';
import { ContentPanel } from './ContentPanel';
import { DepartmentsPanel } from './DepartmentsPanel';
import { UsersPanel } from './UsersPanel';
import {
  useAdminStatsQuery,
  useApproveVerificationMutation,
  useRejectVerificationMutation,
  useVerificationQueueQuery,
} from './adminApi';

/**
 * Two different dashboards, because the roles are different jobs:
 *  - SUPER_ADMIN runs the university's structure: departments and their
 *    admins. They never see or approve individual users.
 *  - DEPT_ADMIN does all user-related work for their own department.
 * The server enforces this; the screens just don't offer what would be refused.
 */
export function AdminScreen() {
  const role = useAuthStore((s) => s.user?.role);
  return role === 'SUPER_ADMIN' ? <SuperAdminDashboard /> : <DepartmentAdminDashboard />;
}

function StatCards() {
  const { data: stats } = useAdminStatsQuery();
  const cards = stats
    ? [
        { label: 'Total Alumni', value: stats.totalAlumni },
        { label: 'Active Users', value: stats.activeUsers },
        { label: 'Job Posts', value: stats.jobPosts },
        { label: 'Upcoming Events', value: stats.upcomingEvents },
      ]
    : [];
  return (
    <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
      {cards.map((stat) => (
        <Card key={stat.label} className="p-[18px]">
          <p className="font-sans text-xs font-semibold text-muted">{stat.label}</p>
          <p className="mt-1.5 font-display text-[26px] font-extrabold text-ink">{stat.value}</p>
        </Card>
      ))}
    </div>
  );
}

function SuperAdminDashboard() {
  const [tab, setTab] = useState<'overview' | 'departments' | 'activity'>('overview');
  return (
    <>
      <div>
        <h1 className="font-display text-xl font-extrabold text-ink">University administration</h1>
        <p className="font-sans text-xs font-medium text-muted">
          Super admin · you set up departments and their admins. Approving and managing people is done by each department&apos;s admins.
        </p>
      </div>

      <TabBar
        label="Admin sections"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: '📊 Overview' },
          { id: 'departments', label: '🏛 Departments' },
          { id: 'activity', label: '🕘 Activity' },
        ]}
      />

      {tab === 'departments' && <DepartmentsPanel />}
      {tab === 'activity' && <ActivityPanel />}
      {tab === 'overview' && (
        <>
          <StatCards />
          <AdministratorsPanel />
        </>
      )}
    </>
  );
}

function DepartmentAdminDashboard() {
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState<'overview' | 'users' | 'content'>('overview');
  const { data: pending = [] } = useVerificationQueueQuery();
  const approve = useApproveVerificationMutation();
  const reject = useRejectVerificationMutation();

  return (
    <>
      <div>
        <h1 className="font-display text-xl font-extrabold text-ink">{user?.managedDepartment ?? ''} department administration</h1>
        <p className="font-sans text-xs font-medium text-muted">
          Department admin · you approve and manage the people in your own department, and can see what they post
        </p>
      </div>

      <TabBar
        label="Admin sections"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: '📊 Overview' },
          { id: 'users', label: '👥 Users' },
          { id: 'content', label: '📝 Content' },
        ]}
      />

      {tab === 'users' && <UsersPanel />}
      {tab === 'content' && <ContentPanel />}
      {tab === 'overview' && (
        <>
          <StatCards />
          <Card className="p-5">
            <div className="mb-3.5">
              <CardTitle>Pending approval</CardTitle>
              <p className="mt-0.5 font-sans text-xs font-medium text-muted">New alumni can&apos;t use the network until you approve them.</p>
            </div>
            {pending.length === 0 ? (
              <EmptyState>All caught up — no pending verifications.</EmptyState>
            ) : (
              pending.map((v) => (
                <div key={v.id} className="flex items-center gap-3 border-t border-line py-3 first:border-t-0 first:pt-0">
                  <PersonLink userId={v.id}>
                    <Avatar src={v.avatar} alt={v.name} size={42} />
                  </PersonLink>
                  <div className="flex-1">
                    <p className="font-display text-[13.5px] font-bold text-ink">
                      <PersonLink userId={v.id}>{v.name}</PersonLink>
                    </p>
                    <p className="font-sans text-xs font-medium text-muted">
                      {v.department} · Student ID {v.studentId} · Batch {v.gradYear}
                    </p>
                  </div>
                  <Button variant="secondary" className="border-line px-3.5 py-2 text-danger" onClick={() => reject.mutate(v.id)}>
                    Reject
                  </Button>
                  <Button variant="success" className="px-3.5 py-2" onClick={() => approve.mutate(v.id)}>
                    Approve
                  </Button>
                </div>
              ))
            )}
          </Card>
        </>
      )}
    </>
  );
}
