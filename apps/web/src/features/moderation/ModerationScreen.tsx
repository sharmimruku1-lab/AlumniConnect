import { useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import {
  IconCheck,
  IconCircleCheck,
  IconFlag,
  IconFlag3,
  IconInfoCircle,
  IconShieldStar,
  IconTrash,
  IconUserCheck,
  IconUsers,
} from '@tabler/icons-react';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { PersonLink } from '@/components/PersonLink';
import { Avatar, Button, Card, Chip, EmptyState, Input, PageHeader, Select, SkeletonList, TabBar } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { timeAgo } from '@/lib/timeAgo';
import {
  type ModApproval,
  type ModReport,
  useBatchMembersQuery,
  useModApprovalsQuery,
  useModApproveMutation,
  useModFlagMutation,
  useModReportMutation,
  useModReportsQuery,
  useMyModerationQuery,
} from './moderationApi';

type Tab = 'approvals' | 'reports' | 'members';

/**
 * A batch moderator's workspace: classmates waiting for approval, reported
 * posts in the batch feed, and the batch's members. Everything here is limited
 * to the batches they moderate; rejecting and suspending stay with the
 * department admin, so the strongest action offered is "Flag to admin".
 */
export function ModerationScreen() {
  const { data, isLoading } = useMyModerationQuery();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab | null) ?? 'approvals';
  const setTab = (t: Tab) => setParams({ tab: t }, { replace: true });

  if (isLoading) return <SkeletonList count={2} />;
  const batches = data?.batches ?? [];
  if (batches.length === 0) return <Navigate to="/app/feed" replace />;

  const pending = batches.reduce((n, b) => n + b.pendingCount, 0);
  const reports = batches.reduce((n, b) => n + b.openReports, 0);

  return (
    <>
      <PageHeader
        title="Moderation"
        subtitle={`You moderate the ${batches.map((b) => b.label).join(', ')} of ${data?.department ?? 'your department'}`}
      />

      <div className="stagger grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
        {batches.map((b) => (
          <Card key={b.id} className="lift p-4">
            <div className="flex items-center gap-2">
              <span className="sky-tile flex h-9 w-9 items-center justify-center rounded-xl">
                <IconShieldStar size={18} stroke={1.8} aria-hidden />
              </span>
              <div>
                <p className="font-display text-[14px] font-extrabold text-ink">{b.label}</p>
                {b.graduationYear && <p className="font-sans text-[11.5px] font-medium text-muted">Class of {b.graduationYear}</p>}
              </div>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-1 text-center">
              {([
                ['members', b.memberCount],
                ['waiting', b.pendingCount],
                ['reports', b.openReports],
              ] as const).map(([label, n]) => (
                <div key={label} className="rounded-xl bg-primary-tint/50 px-1 py-1.5">
                  <p className="font-display text-[17px] font-extrabold leading-tight text-ink"><AnimatedNumber value={n} /></p>
                  <p className="font-sans text-[11px] font-medium text-muted">{label}</p>
                </div>
              ))}
            </div>
          </Card>
        ))}
      </div>

      <TabBar
        label="Moderation sections"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'approvals', label: 'Approvals', icon: IconUserCheck, count: pending },
          { id: 'reports', label: 'Reports', icon: IconFlag, count: reports },
          { id: 'members', label: 'Members', icon: IconUsers },
        ]}
      />

      <div key={tab} className="flex animate-fade-up flex-col gap-3">
        {tab === 'approvals' && <ApprovalsList />}
        {tab === 'reports' && <ReportsList />}
        {tab === 'members' && <MembersList batches={batches.map((b) => ({ id: b.id, label: b.label }))} />}
      </div>
    </>
  );
}

function errorText(e: unknown) {
  return e instanceof ApiError ? e.message : 'Something went wrong';
}

function ApprovalsList() {
  const { data = [], isLoading } = useModApprovalsQuery();
  if (isLoading) return <SkeletonList count={2} />;
  if (data.length === 0) return <EmptyState icon={IconCircleCheck}>Nobody from your batch is waiting for approval.</EmptyState>;
  return (
    <>
      <p className="flex items-start gap-2 rounded-[14px] bg-primary-tint/70 px-4 py-3 font-sans text-[13px] font-medium text-primary-deep">
        <IconInfoCircle size={18} stroke={1.8} className="mt-px shrink-0" aria-hidden />
        Approve classmates you recognise. If something looks wrong, flag it: your department admin decides, and only they can decline.
      </p>
      <div className="stagger flex flex-col gap-3">
        {data.map((p) => (
          <ApprovalRow key={p.id} person={p} />
        ))}
      </div>
    </>
  );
}

function ApprovalRow({ person }: { person: ModApproval }) {
  const approve = useModApproveMutation();
  const flag = useModFlagMutation();
  const [flagging, setFlagging] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-3">
        <Avatar src={person.avatar} alt="" size={46} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[14.5px] font-bold text-ink">{person.name}</p>
          <p className="truncate font-sans text-[12.5px] font-medium text-muted">
            {person.batch} · Class of {person.gradYear} · ID {person.studentId || '—'} · signed up {timeAgo(person.signedUpAt)}
          </p>
        </div>
        {person.flag ? (
          <Chip tone="amber" icon={IconFlag3}>Flagged to admin</Chip>
        ) : (
          <div className="flex gap-2">
            <Button
              variant="success"
              className="px-4 py-2"
              disabled={approve.isPending}
              onClick={() => approve.mutate(person.id, { onError: (e) => setError(errorText(e)) })}
            >
              <IconCheck size={17} stroke={2.2} aria-hidden />
              {approve.isPending ? 'Approving…' : 'Approve'}
            </Button>
            <Button variant="secondary" className="px-4 py-2" onClick={() => setFlagging((v) => !v)}>
              <IconFlag size={16} stroke={1.9} aria-hidden />
              Flag to admin
            </Button>
          </div>
        )}
      </div>
      {person.flag && (
        <p className="mt-2.5 rounded-xl bg-warn-tint/70 px-3 py-2 font-sans text-[12.5px] font-medium text-warn">
          {person.flag.by}: "{person.flag.note}" · {timeAgo(person.flag.at)}. Waiting for your department admin.
        </p>
      )}
      {flagging && !person.flag && (
        <div className="mt-3 flex animate-fade-down flex-wrap gap-2">
          <Input
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What should the admin check? e.g. not on our batch list"
            aria-label="Note for the department admin"
            className="min-w-[220px] flex-1"
          />
          <Button
            className="px-5 py-2.5"
            disabled={note.trim().length < 3 || flag.isPending}
            onClick={() =>
              flag.mutate({ userId: person.id, note: note.trim() }, { onSuccess: () => setFlagging(false), onError: (e) => setError(errorText(e)) })
            }
          >
            Send to admin
          </Button>
        </div>
      )}
      {error && <p className="mt-2 font-sans text-xs font-semibold text-danger">{error}</p>}
    </Card>
  );
}

function ReportsList() {
  const { data = [], isLoading } = useModReportsQuery();
  if (isLoading) return <SkeletonList variant="post" count={2} />;
  if (data.length === 0) {
    return <EmptyState icon={IconCircleCheck}>No open reports for your batch right now.</EmptyState>;
  }
  return (
    <div className="stagger flex flex-col gap-3">
      <p className="flex items-start gap-2 rounded-[14px] bg-primary-tint/70 px-4 py-3 font-sans text-[13px] font-medium text-primary-deep">
        <IconInfoCircle size={18} stroke={1.8} className="mt-px shrink-0" aria-hidden />
        You review reports on your batch feed, and department-feed posts by people in your batch. Keep it closes the report and leaves the post up. Remove post deletes the post from the feed.
      </p>
      {data.map((r) => (
        <ReportRow key={r.id} report={r} />
      ))}
    </div>
  );
}

function ReportRow({ report }: { report: ModReport }) {
  const act = useModReportMutation();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const feedLabel = report.feed === 'batch' ? `${report.batch} feed` : `Department feed · ${report.batch}`;
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone="red" icon={IconFlag}>{report.reason}</Chip>
        <Chip tone="gray">{feedLabel}</Chip>
        <span className="font-sans text-[12.5px] font-medium text-muted">
          reported by {report.reportedBy} · {timeAgo(report.at)}
        </span>
      </div>
      <div className="mt-3 rounded-2xl border border-primary-tint bg-white/70 p-3.5">
        <div className="flex items-center gap-2.5">
          <PersonLink userId={report.post.author.id}><Avatar src={report.post.author.avatar} alt="" size={32} /></PersonLink>
          <p className="font-display text-[13px] font-bold text-ink">
            <PersonLink userId={report.post.author.id}>{report.post.author.name}</PersonLink>
            <span className="ml-1.5 font-sans text-[12px] font-medium text-muted">{timeAgo(report.post.createdAt)}</span>
          </p>
        </div>
        <p className="mt-2 whitespace-pre-wrap break-words font-sans text-[14px] leading-relaxed text-ink">{report.post.text}</p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {report.canRemove && (
          confirmRemove ? (
            <>
              <Button variant="danger" className="px-4 py-2" disabled={act.isPending} onClick={() => act.mutate({ reportId: report.id, action: 'remove' })}>
                <IconTrash size={16} stroke={1.9} aria-hidden />
                Confirm remove
              </Button>
              <Button variant="ghost" className="px-4 py-2" onClick={() => setConfirmRemove(false)}>Cancel</Button>
            </>
          ) : (
            <Button variant="danger" className="px-4 py-2" onClick={() => setConfirmRemove(true)}>
              <IconTrash size={16} stroke={1.9} aria-hidden />
              Remove post
            </Button>
          )
        )}
        <Button variant="secondary" className="px-4 py-2" disabled={act.isPending} onClick={() => act.mutate({ reportId: report.id, action: 'dismiss' })}>
          Keep it (dismiss)
        </Button>
      </div>
    </Card>
  );
}

function MembersList({ batches }: { batches: { id: string; label: string }[] }) {
  const [batchId, setBatchId] = useState(batches[0]!.id);
  const { data = [], isLoading } = useBatchMembersQuery(batchId);
  return (
    <>
      {batches.length > 1 && (
        <Select value={batchId} onChange={(e) => setBatchId(e.target.value)} aria-label="Batch" className="w-auto self-start">
          {batches.map((b) => (
            <option key={b.id} value={b.id}>{b.label}</option>
          ))}
        </Select>
      )}
      {isLoading ? (
        <SkeletonList variant="card" count={3} />
      ) : data.length === 0 ? (
        <EmptyState icon={IconUsers}>No approved members in this batch yet.</EmptyState>
      ) : (
        <div className="stagger grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
          {data.map((m) => (
            <Card key={m.id} interactive className="flex items-center gap-3 p-3.5">
              <PersonLink userId={m.id}><Avatar src={m.avatar} alt="" size={42} /></PersonLink>
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-[13.5px] font-bold text-ink"><PersonLink userId={m.id}>{m.name}</PersonLink></p>
                <p className="truncate font-sans text-[12px] font-medium text-muted">{m.title || `Class of ${m.gradYear}`}</p>
              </div>
              {m.isModerator && <Chip tone="violet" icon={IconShieldStar}>Mod</Chip>}
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
