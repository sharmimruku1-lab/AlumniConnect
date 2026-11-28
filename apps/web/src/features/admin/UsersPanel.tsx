import { AnimatedNumber } from '@/components/AnimatedNumber';
import { Link, useSearchParams } from 'react-router-dom';
import { useState } from 'react';
import { Avatar, Button, Card, CardTitle, EmptyState, Input, Select, Textarea, SkeletonList } from '@/components/ui';
import { cn } from '@/lib/cn';
import { timeAgo } from '@/lib/timeAgo';
import { EventItem, JobItem, PostItem } from './ContentCards';
import { ApiError } from '@/lib/apiClient';
import {
  type UserState,
  useAdminUserDetailQuery,
  useUserActivityQuery,
  useAdminUsersQuery,
  useBatchesQuery,
  useSetMemberBatchMutation,
  useReactivateUserMutation,
  useSuspendUserMutation,
} from './adminApi';

const STATE_STYLE: Record<UserState, { label: string; cls: string }> = {
  active: { label: 'Active', cls: 'bg-success-tint text-[#047857]' },
  pending: { label: 'Waiting', cls: 'bg-warn-tint text-warn' },
  suspended: { label: 'Suspended', cls: 'bg-danger-tint text-danger' },
  unverified: { label: 'Email not verified', cls: 'bg-[#EEF2F8] text-muted' },
};

const ACTION_LABEL: Record<string, string> = {
  USER_APPROVED: 'Approved',
  USER_REJECTED: 'Rejected',
  USER_SUSPENDED: 'Suspended',
  USER_REACTIVATED: 'Reactivated',
  USER_FLAGGED: 'Flagged by a batch moderator',
  MEMBER_BATCH_CHANGED: 'Batch changed',
  MODERATOR_ADDED: 'Made a batch moderator',
  MODERATOR_REMOVED: 'Moderator role removed',
  POST_REMOVED: 'Post removed by a moderator',
  COMMENT_REMOVED: 'Comment removed by a moderator',
};

export function StateBadge({ state }: { state: UserState }) {
  return <span className={cn('whitespace-nowrap rounded-full px-2.5 py-[3px] font-sans text-[11.5px] font-semibold', STATE_STYLE[state].cls)}>{STATE_STYLE[state].label}</span>;
}

/** A department admin's user list: searchable, with details, suspend/reactivate and the audit history. */
export function UsersPanel() {
  const [q, setQ] = useState('');
  const [state, setState] = useState('');
  const [params] = useSearchParams();
  // ?batch=none (linked from Batches) opens the list of members not in a batch yet.
  const [batch, setBatch] = useState(params.get('batch') ?? '');
  const [openId, setOpenId] = useState<string | null>(null);
  const { data: batchData } = useBatchesQuery();

  const { data, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } = useAdminUsersQuery({ q, state, department: '', batch });
  const users = data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <>
      <Card className="flex flex-wrap gap-2.5 p-4">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or student ID…" aria-label="Search users" className="min-w-[220px] flex-1" />
        <Select value={state} onChange={(e) => setState(e.target.value)} aria-label="Status" className="w-auto">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="pending">Pending approval</option>
          <option value="suspended">Suspended</option>
          <option value="unverified">Email not verified</option>
        </Select>
        <Select value={batch} onChange={(e) => setBatch(e.target.value)} aria-label="Batch" className="w-auto">
          <option value="">All batches</option>
          <option value="none">Not in a batch</option>
          {(batchData?.batches ?? []).map((b) => (
            <option key={b.id} value={b.id}>
              {b.label}
              {b.archived ? ' (archived)' : ''}
            </option>
          ))}
        </Select>
      </Card>

      <Card className="p-2">
        {isLoading ? (
          <SkeletonList count={4} />
        ) : users.length === 0 ? (
          <EmptyState>No users match.</EmptyState>
        ) : (
          users.map((u) => (
            <div key={u.id} className="border-b border-line last:border-b-0">
              <button
                type="button"
                onClick={() => setOpenId((id) => (id === u.id ? null : u.id))}
                className="flex w-full cursor-pointer items-center gap-3 rounded-[14px] border-none bg-transparent p-3 text-left transition hover:bg-white/80"
              >
                <Avatar src={u.avatar} alt="" size={38} />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-[13.5px] font-bold text-ink">{u.name}</p>
                  <p className="truncate font-sans text-xs font-medium text-muted">
                    {u.email} · {u.batch ?? 'No batch'} · Class of {u.gradYear}
                  </p>
                </div>
                <StateBadge state={u.state} />
              </button>
              {openId === u.id && <UserDetail userId={u.id} />}
            </div>
          ))
        )}
      </Card>

      {hasNextPage && (
        <Button variant="secondary" className="self-center px-6 py-2.5" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
          {isFetchingNextPage ? 'Loading…' : 'Load more'}
        </Button>
      )}
    </>
  );
}

function UserDetail({ userId }: { userId: string }) {
  const { data: d } = useAdminUserDetailQuery(userId);
  const suspend = useSuspendUserMutation();
  const reactivate = useReactivateUserMutation();
  const [reason, setReason] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!d) return <p className="px-4 pb-4 font-sans text-xs text-faint">Loading…</p>;
  const fail = (err: unknown) => setError(err instanceof ApiError ? err.message : 'Something went wrong');

  return (
    <div className="mx-2 mb-3 rounded-[16px] border border-primary-tint bg-white/85 p-4">
      <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 font-sans text-xs font-medium text-muted sm:grid-cols-3">
        <span>Student ID: <b className="text-ink">{d.studentId || '—'}</b></span>
        <span>Phone: <b className="text-ink">{d.phone ?? '—'}</b></span>
        <span>Location: <b className="text-ink">{[d.city, d.country].filter(Boolean).join(', ') || '—'}</b></span>
        <span>Work: <b className="text-ink">{d.title || '—'}</b></span>
        <span>Joined: <b className="text-ink">{new Date(d.joinedAt).toLocaleDateString()}</b></span>
      </div>

      <PlaceInBatch userId={d.id} batchId={d.batchId} />

      <Link to={`/app/profile/${d.id}`} className="mt-3 inline-block font-sans text-xs font-bold text-primary-dark hover:underline">
        View full profile →
      </Link>

      <div className="mt-3 flex flex-wrap gap-2 font-sans text-xs font-semibold text-ink">
        {(
          [
            ['Posts', d.activity.posts],
            ['Comments', d.activity.comments],
            ['Connections', d.activity.connections],
            ['Jobs posted', d.activity.jobs],
            ['Reports against', d.activity.reportsAgainst],
          ] as const
        ).map(([label, n]) => (
          <span key={label} className={cn('rounded-full bg-primary-tint/70 px-3 py-1', label === 'Reports against' && n > 0 && 'bg-danger-tint text-danger')}>
            {label}: <AnimatedNumber value={n} />
          </span>
        ))}
      </div>

      <div className="mt-4">
        {d.state === 'suspended' ? (
          <Button variant="success" className="px-4 py-2" disabled={reactivate.isPending} onClick={() => reactivate.mutate({ id: d.id }, { onError: fail })}>
            Reactivate account
          </Button>
        ) : confirming ? (
          <div className="flex flex-col gap-2">
            <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for suspension (recorded in the audit trail)" aria-label="Suspension reason" />
            <div className="flex gap-2">
              <Button
                variant="danger"
                className="px-4 py-2"
                disabled={suspend.isPending || reason.trim().length < 3}
                onClick={() =>
                  suspend.mutate({ id: d.id, reason: reason.trim() }, { onSuccess: () => { setConfirming(false); setReason(''); }, onError: fail })
                }
              >
                Confirm suspension
              </Button>
              <Button variant="secondary" className="px-4 py-2" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="secondary" className="px-4 py-2 text-danger" onClick={() => setConfirming(true)}>
            Suspend account…
          </Button>
        )}
        {error && <p className="mt-2 font-sans text-xs font-semibold text-danger">{error}</p>}
      </div>

      <UserActivity userId={d.id} />

      <div className="mt-4 border-t border-line pt-3">
        <CardTitle>History</CardTitle>
        {d.history.length === 0 ? (
          <p className="mt-1 font-sans text-xs font-medium text-faint">No admin actions recorded.</p>
        ) : (
          d.history.map((h) => (
            <p key={h.id} className="mt-1.5 font-sans text-xs font-medium text-muted">
              <b className="text-ink">{ACTION_LABEL[h.action] ?? h.action}</b> by {h.actor} · {new Date(h.at).toLocaleString()}
              {h.details && <> — “{h.details}”</>}
            </p>
          ))
        )}
      </div>
    </div>
  );
}

type ActivityTab = 'posts' | 'comments' | 'jobs' | 'events' | 'connections';

/** What this student has posted and done — the read-only counterpart of their own app. */
function UserActivity({ userId }: { userId: string }) {
  const { data, isLoading } = useUserActivityQuery(userId);
  const [tab, setTab] = useState<ActivityTab>('posts');
  if (isLoading || !data) return <p className="mt-4 font-sans text-xs text-faint">Loading activity…</p>;

  const counts: Record<ActivityTab, number> = {
    posts: data.posts.length,
    comments: data.comments.length,
    jobs: data.jobs.length,
    events: data.events.length + data.rsvps.length,
    connections: data.connections.length,
  };
  const empty = <p className="font-sans text-xs font-medium text-faint">Nothing here yet.</p>;

  return (
    <div className="mt-4 border-t border-line pt-3">
      <CardTitle>Activity</CardTitle>
      <div className="mt-2 flex flex-wrap gap-1.5" role="tablist" aria-label="Activity">
        {(Object.keys(counts) as ActivityTab[]).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={cn(
              'cursor-pointer rounded-full border-none px-3 py-1 font-display text-[11.5px] font-bold capitalize',
              tab === k ? 'btn-primary' : 'bg-primary-tint/60 text-ink hover:bg-primary-tint',
            )}
          >
            {k} (<AnimatedNumber value={counts[k]} />)
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-col gap-2.5">
        {tab === 'posts' && (data.posts.length ? data.posts.map((p) => <PostItem key={p.id} post={p} showAuthor={false} />) : empty)}
        {tab === 'comments' &&
          (data.comments.length
            ? data.comments.map((c) => (
                <div key={c.id} className="rounded-[14px] border border-primary-tint bg-white/80 p-3 font-sans text-xs text-ink">
                  <p className="whitespace-pre-wrap">{c.text}</p>
                  <p className="mt-1.5 text-[11px] font-medium text-muted">
                    on {c.post.author.name}&apos;s post “{c.post.text}” · {timeAgo(c.createdAt)}
                  </p>
                </div>
              ))
            : empty)}
        {tab === 'jobs' && (data.jobs.length ? data.jobs.map((j) => <JobItem key={j.id} job={j} />) : empty)}
        {tab === 'events' && (
          <>
            {data.events.map((e) => <EventItem key={e.id} event={e} />)}
            {data.rsvps.length > 0 && (
              <p className="font-sans text-xs font-medium text-muted">
                RSVPs: {data.rsvps.map((r) => `${r.title} (${r.status.replace('_', ' ').toLowerCase()})`).join(' · ')}
              </p>
            )}
            {data.events.length === 0 && data.rsvps.length === 0 && empty}
          </>
        )}
        {tab === 'connections' &&
          (data.connections.length ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {data.connections.map((c) => (
                <div key={c.id} className="flex items-center gap-2.5 rounded-[14px] border border-primary-tint bg-white/80 p-2.5">
                  <Avatar src={c.avatar} alt="" size={32} />
                  <div className="min-w-0">
                    <p className="truncate font-display text-[12.5px] font-bold text-ink">{c.name}</p>
                    <p className="truncate font-sans text-[11px] font-medium text-muted">{c.department} · Class of {c.gradYear}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            empty
          ))}
      </div>
    </div>
  );
}

/** Put a member in a batch, or move them. Moving ends their moderator role for the batch they leave. */
function PlaceInBatch({ userId, batchId }: { userId: string; batchId: string | null }) {
  const { data } = useBatchesQuery();
  const setBatch = useSetMemberBatchMutation();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const options = (data?.batches ?? []).filter((b) => !b.archived || b.id === batchId);
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 font-sans text-xs font-medium text-muted">
      <label htmlFor={`batch-${userId}`}>Batch:</label>
      <Select
        id={`batch-${userId}`}
        value={batchId ?? ''}
        disabled={setBatch.isPending}
        onChange={(e) => {
          setError(null);
          setSaved(false);
          setBatch.mutate(
            { userId, batchId: e.target.value || null },
            { onSuccess: () => setSaved(true), onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not change the batch') },
          );
        }}
        className="w-auto py-1.5 text-[13px]"
      >
        <option value="">Not in a batch</option>
        {options.map((b) => (
          <option key={b.id} value={b.id}>{b.label}</option>
        ))}
      </Select>
      {saved && <span className="font-semibold text-success">Saved</span>}
      {error && <span className="font-semibold text-danger">{error}</span>}
    </div>
  );
}
