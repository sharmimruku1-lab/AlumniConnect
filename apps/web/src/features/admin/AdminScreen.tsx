import { Avatar, Button, Card, CardTitle, EmptyState } from '@/components/ui';
import { useAuthStore } from '@/stores/useAuthStore';
import { useState } from 'react';
import { TabBar } from '@/components/ui';
import { AdministratorsPanel } from './AdministratorsPanel';
import { UsersPanel } from './UsersPanel';
import { DepartmentsPanel } from './DepartmentsPanel';
import { ActivityPanel } from './ActivityPanel';
import {
  useAdminStatsQuery,
  useApproveVerificationMutation,
  useDismissReportMutation,
  useModerationQueueQuery,
  useRejectVerificationMutation,
  useRemoveReportedPostMutation,
  useVerificationQueueQuery,
} from './adminApi';

/**
 * Admin dashboard: Module 19 (Reports & Analytics) stats, plus the alumni
 * verification queue and moderation queue. Scoped server-side to the
 * logged-in admin's department (DEPT_ADMIN) or the whole university
 * (SUPER_ADMIN) — see apps/api's admin module.
 */
export function AdminScreen() {
  const user = useAuthStore((s) => s.user);
  const isSuper = user?.role === 'SUPER_ADMIN';
  const [tab, setTab] = useState<'overview' | 'users' | 'departments' | 'activity'>('overview');
  const { data: stats } = useAdminStatsQuery();
  const { data: pendingVerifications = [] } = useVerificationQueueQuery();
  const { data: moderationQueue = [] } = useModerationQueueQuery();
  const approveVerification = useApproveVerificationMutation();
  const rejectVerification = useRejectVerificationMutation();
  const dismissReport = useDismissReportMutation();
  const removeReportedPost = useRemoveReportedPostMutation();

  const statCards = stats
    ? [
        { label: 'Total Alumni', value: stats.totalAlumni },
        { label: 'Active Users', value: stats.activeUsers },
        { label: 'Job Posts', value: stats.jobPosts },
        { label: 'Upcoming Events', value: stats.upcomingEvents },
      ]
    : [];

  return (
    <>
      <div>
        <h1 className="font-display text-xl font-extrabold text-ink">
          {isSuper ? 'University administration' : `${user?.managedDepartment ?? ''} department administration`}
        </h1>
        <p className="font-sans text-xs font-medium text-muted">
          {isSuper ? 'Super admin · you can see and act on every department' : 'Department admin · you can only see and act on your own department'}
        </p>
      </div>

      <TabBar
        label="Admin sections"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: '📊 Overview' },
          { id: 'users', label: '👥 Users' },
          ...(isSuper
            ? [
                { id: 'departments' as const, label: '🏛 Departments' },
                { id: 'activity' as const, label: '🕘 Activity' },
              ]
            : []),
        ]}
      />

      {tab === 'users' && <UsersPanel />}
      {tab === 'departments' && isSuper && <DepartmentsPanel />}
      {tab === 'activity' && isSuper && <ActivityPanel />}
      {tab === 'overview' && (
        <>
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {statCards.map((stat) => (
          <Card key={stat.label} className="p-[18px]">
            <p className="font-sans text-xs font-semibold text-muted">{stat.label}</p>
            <p className="mt-1.5 font-display text-[26px] font-extrabold text-ink">{stat.value}</p>
          </Card>
        ))}
      </div>

      <Card className="p-5">
        <div className="mb-3.5">
          <CardTitle>Pending approval</CardTitle>
          <p className="mt-0.5 font-sans text-xs font-medium text-muted">New alumni can't use the network until you approve them.</p>
        </div>
        {pendingVerifications.length === 0 ? (
          <EmptyState>All caught up — no pending verifications.</EmptyState>
        ) : (
          pendingVerifications.map((v) => (
            <div key={v.id} className="flex items-center gap-3 border-t border-line py-3 first:border-t-0 first:pt-0">
              <Avatar src={v.avatar} alt={v.name} size={42} />
              <div className="flex-1">
                <p className="font-display text-[13.5px] font-bold text-ink">{v.name}</p>
                <p className="font-sans text-xs font-medium text-muted">
                  {v.department} · Student ID {v.studentId} · Batch {v.gradYear}
                </p>
              </div>
              <Button
                variant="secondary"
                className="border-line px-3.5 py-2 text-danger"
                onClick={() => rejectVerification.mutate(v.id)}
              >
                Reject
              </Button>
              <Button variant="success" className="px-3.5 py-2" onClick={() => approveVerification.mutate(v.id)}>
                Approve
              </Button>
            </div>
          ))
        )}
      </Card>

      <Card className="p-5">
        <div className="mb-3.5">
          <CardTitle>Content moderation queue</CardTitle>
        </div>
        {moderationQueue.length === 0 ? (
          <EmptyState>Queue is clear.</EmptyState>
        ) : (
          moderationQueue.map((m) => (
            <div key={m.id} className="flex items-center gap-3 border-t border-line py-3 first:border-t-0 first:pt-0">
              <div className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[10px] bg-accent-tint text-lg">
                🚩
              </div>
              <div className="flex-1">
                <p className="font-display text-[13.5px] font-bold text-ink">{m.post.text}</p>
                <p className="font-sans text-xs font-medium text-muted">
                  Reported by {m.reportedBy} · {m.reason}
                </p>
              </div>
              <Button variant="secondary" className="px-3.5 py-2" onClick={() => dismissReport.mutate(m.id)}>
                Dismiss
              </Button>
              <Button variant="danger" className="px-3.5 py-2" onClick={() => removeReportedPost.mutate(m.id)}>
                Remove post
              </Button>
            </div>
          ))
        )}
      </Card>
      {isSuper && <AdministratorsPanel />}
        </>
      )}
    </>
  );
}
