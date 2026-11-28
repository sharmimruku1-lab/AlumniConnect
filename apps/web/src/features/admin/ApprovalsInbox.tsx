import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { IconCheck, IconChevronRight, IconCircleCheck, IconFlag3, IconInfoCircle, IconUserCheck, IconX } from '@tabler/icons-react';
import { Avatar, Button, Card, Chip, EmptyState, SkeletonList } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { cn } from '@/lib/cn';
import { timeAgo } from '@/lib/timeAgo';
import {
  useAdminUserDetailQuery,
  useApproveVerificationMutation,
  useRejectVerificationMutation,
  useVerificationQueueQuery,
} from './adminApi';

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="font-sans text-[12px] font-medium text-faint">{label}</p>
      <p className="font-sans text-[14px] font-semibold text-ink">{children}</p>
    </div>
  );
}

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);

/**
 * Approvals as an inbox: pick a person on the left, check their details on the
 * right, approve or decline. Keyboard: A approve · D decline (press again to
 * confirm) · J / K next and previous.
 */
export function ApprovalsInbox() {
  const { data: queue = [], isLoading } = useVerificationQueueQuery();
  const approve = useApproveVerificationMutation();
  const reject = useRejectVerificationMutation();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmDecline, setConfirmDecline] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Keep a valid selection as the queue changes (first load, after a decision).
  const selected = queue.find((p) => p.id === selectedId) ?? queue[0] ?? null;
  const index = selected ? queue.indexOf(selected) : -1;
  const { data: detail } = useAdminUserDetailQuery(selected?.id ?? null);
  const busy = approve.isPending || reject.isPending;

  useEffect(() => setConfirmDecline(false), [selected?.id]);

  function moveTo(i: number) {
    const next = queue[Math.max(0, Math.min(queue.length - 1, i))];
    if (next) setSelectedId(next.id);
  }

  function afterDecision() {
    setError(null);
    setConfirmDecline(false);
    // Move to the next person (or the previous one if this was the last).
    const next = queue[index + 1] ?? queue[index - 1] ?? null;
    setSelectedId(next?.id ?? null);
  }
  const onError = (err: unknown) => setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.');

  function doApprove() {
    if (!selected || busy) return;
    approve.mutate(selected.id, { onSuccess: afterDecision, onError });
  }
  function doDecline() {
    if (!selected || busy) return;
    if (!confirmDecline) return setConfirmDecline(true);
    reject.mutate(selected.id, { onSuccess: afterDecision, onError });
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      const k = e.key.toLowerCase();
      if (k === 'a') doApprove();
      else if (k === 'd') doDecline();
      else if (k === 'j') moveTo(index + 1);
      else if (k === 'k') moveTo(index - 1);
      else if (k === 'escape') setConfirmDecline(false);
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (isLoading) return <SkeletonList count={3} />;
  if (queue.length === 0 || !selected) {
    return (
      <Card>
        <EmptyState icon={IconUserCheck}>All caught up. New applicants from your department will appear here, and you'll get an email when someone is waiting.</EmptyState>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
      <Card className="p-2">
        <ul className="stagger flex flex-col gap-1" aria-label="People waiting for approval">
          {queue.map((p) => {
            const active = p.id === selected.id;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(p.id)}
                  aria-current={active}
                  className={cn(
                    'flex w-full cursor-pointer items-center gap-3 rounded-[14px] border px-3 py-2.5 text-left transition',
                    active ? 'border-primary-tint bg-white shadow-glass' : 'border-transparent bg-transparent hover:bg-white/70',
                  )}
                >
                  <Avatar src={p.avatar} alt="" size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-[14px] font-bold text-ink">{p.name}</p>
                    <p className="truncate font-sans text-[12.5px] font-medium text-muted">{p.batch ?? 'No batch'} · ID {p.studentId || '—'}</p>
                  </div>
                  {p.flag && <IconFlag3 size={16} className="shrink-0 text-warn" aria-label="Flagged by a moderator" />}
                  {active && <IconChevronRight size={18} className="shrink-0 text-primary-dark" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card strong key={selected.id} className="flex animate-slide-in-right flex-col gap-5 p-6">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar src={selected.avatar} alt="" size={60} />
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-[20px] font-extrabold text-ink">{selected.name}</h2>
            <p className="truncate font-sans text-[14px] font-medium text-muted">{detail?.email ?? '…'}</p>
          </div>
          <Chip tone="amber">Waiting for you</Chip>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-4">
          <Fact label="Student ID">{selected.studentId || '—'}</Fact>
          <Fact label="Batch">{selected.batch ?? 'Not chosen'}</Fact>
          <Fact label="Class of">{selected.gradYear}</Fact>
          <Fact label="Email">
            <span className="inline-flex items-center gap-1 text-success">
              <IconCircleCheck size={16} stroke={2} aria-hidden /> Verified
            </span>
          </Fact>
          <Fact label="Registered">{detail ? `${new Date(detail.joinedAt).toLocaleDateString()} · ${timeAgo(detail.joinedAt)}` : '…'}</Fact>
          {detail?.phone && <Fact label="Phone">{detail.phone}</Fact>}
          {(detail?.city || detail?.country) && <Fact label="Location">{[detail.city, detail.country].filter(Boolean).join(', ')}</Fact>}
        </div>

        {selected.flag && (
          <div className="flex items-start gap-2 rounded-[14px] bg-warn-tint/80 px-4 py-3 font-sans text-[13.5px] font-medium text-warn">
            <IconFlag3 size={18} stroke={1.8} className="mt-px shrink-0" aria-hidden />
            <span>
              <b>{selected.flag.by}</b>, a moderator of the {selected.batch}, flagged this for you: "{selected.flag.note}"
            </span>
          </div>
        )}

        <div className="flex items-start gap-2 rounded-[14px] bg-primary-tint/70 px-4 py-3 font-sans text-[13.5px] font-medium text-primary-deep">
          <IconInfoCircle size={18} stroke={1.8} className="mt-px shrink-0" aria-hidden />
          They'll get an email as soon as you decide. Declining suspends the account; you can reactivate it later from People.
        </div>

        <Link to={`/app/profile/${selected.id}`} className="font-display text-[13px] font-bold">
          View full profile →
        </Link>

        {error && <p className="font-sans text-[13px] font-semibold text-danger">{error}</p>}

        <div className="mt-auto flex flex-wrap gap-2.5">
          <Button variant="success" className="flex-1 py-3 text-[14px]" onClick={doApprove} disabled={busy}>
            <IconCheck size={18} stroke={2.2} aria-hidden />
            {approve.isPending ? 'Approving…' : 'Approve'}
          </Button>
          {confirmDecline ? (
            <>
              <Button variant="danger" className="py-3" onClick={doDecline} disabled={busy}>
                <IconX size={18} stroke={2} aria-hidden />
                {reject.isPending ? 'Declining…' : 'Confirm decline'}
              </Button>
              <Button variant="ghost" className="py-3" onClick={() => setConfirmDecline(false)}>
                Cancel
              </Button>
            </>
          ) : (
            <Button variant="danger" className="px-6 py-3" onClick={doDecline} disabled={busy}>
              Decline
            </Button>
          )}
        </div>
        <p className="hidden font-sans text-[12px] font-medium text-faint app:block">
          Keyboard: <kbd className="font-semibold">A</kbd> approve · <kbd className="font-semibold">D</kbd> decline · <kbd className="font-semibold">J</kbd> / <kbd className="font-semibold">K</kbd> next and previous
        </p>
      </Card>
    </div>
  );
}
