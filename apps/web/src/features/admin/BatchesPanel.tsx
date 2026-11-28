import { type FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  IconArchive,
  IconArchiveOff,
  IconInfoCircle,
  IconPencil,
  IconPlus,
  IconSchool,
  IconShieldStar,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { PersonLink } from '@/components/PersonLink';
import { Avatar, Button, Card, CardTitle, Chip, EmptyState, Input, Select, SkeletonList } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { batchLabel } from '@/lib/batch';
import { timeAgo } from '@/lib/timeAgo';
import { LABEL } from './ActivityPanel';
import {
  type ApiBatch,
  useAddModeratorMutation,
  useBatchActivityQuery,
  useBatchesQuery,
  useCreateBatchMutation,
  useDeleteBatchMutation,
  useModeratorCandidatesQuery,
  useRemoveModeratorMutation,
  useUpdateBatchMutation,
} from './adminApi';

const errorText = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong');

/**
 * Department admin: the department's batches ("51st batch"), who moderates
 * each, and what the moderators have done. Moderators are picked from the
 * department's approved members — no emails to type.
 */
export function BatchesPanel() {
  const { data, isLoading } = useBatchesQuery();
  const batches = data?.batches ?? [];
  const active = batches.filter((b) => !b.archived);
  const archived = batches.filter((b) => b.archived);

  return (
    <>
      <CreateBatchCard />
      {data && data.unplacedMembers > 0 && (
        <p className="flex items-start gap-2 rounded-[14px] bg-warn-tint/80 px-4 py-3 font-sans text-[13px] font-medium text-warn">
          <IconInfoCircle size={18} stroke={1.8} className="mt-px shrink-0" aria-hidden />
          <span>
            <AnimatedNumber value={data.unplacedMembers} /> {data.unplacedMembers === 1 ? 'member is' : 'members are'} not in a batch yet. They can choose
            it themselves, or you can place them from{' '}
            <Link to="/app/admin?tab=people&batch=none" className="font-bold text-warn underline">People</Link>.
          </span>
        </p>
      )}
      {isLoading ? (
        <SkeletonList count={3} />
      ) : batches.length === 0 ? (
        <Card className="p-2">
          <EmptyState icon={IconSchool}>No batches yet. Add your department's batches above (for example 51, 52, 53) so members can join them.</EmptyState>
        </Card>
      ) : (
        <div className="stagger grid gap-3.5 lg:grid-cols-2">
          {active.map((b) => (
            <BatchCard key={b.id} batch={b} />
          ))}
        </div>
      )}
      {archived.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer font-display text-[13px] font-bold text-muted">Archived batches ({archived.length})</summary>
          <div className="mt-3 grid gap-3.5 lg:grid-cols-2">
            {archived.map((b) => (
              <BatchCard key={b.id} batch={b} />
            ))}
          </div>
        </details>
      )}
      <ModeratorActivity />
    </>
  );
}

function CreateBatchCard() {
  const create = useCreateBatchMutation();
  const [number, setNumber] = useState('');
  const [year, setYear] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const n = Number(number);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!Number.isInteger(n) || n < 1) return;
    setMessage(null);
    create.mutate(
      { number: n, graduationYear: year ? Number(year) : null },
      {
        onSuccess: () => {
          setMessage({ ok: true, text: `Added the ${batchLabel(n)}.` });
          setNumber('');
          setYear('');
        },
        onError: (err) => setMessage({ ok: false, text: errorText(err) }),
      },
    );
  }

  return (
    <Card className="p-5">
      <CardTitle>Add a batch</CardTitle>
      <form onSubmit={submit} className="mt-3 flex flex-wrap items-center gap-2.5">
        <div className="w-[190px]">
          <Input
            inputMode="numeric"
            value={number}
            onChange={(e) => setNumber(e.target.value.replace(/\D/g, '').slice(0, 3))}
            placeholder="Batch number, e.g. 51"
            aria-label="Batch number"
            className="py-2.5"
          />
        </div>
        <div className="w-[220px]">
          <Input
            inputMode="numeric"
            value={year}
            onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="Graduation year (optional)"
            aria-label="Graduation year (optional)"
            className="py-2.5"
          />
        </div>
        <Button type="submit" className="px-5 py-2.5" disabled={!number || create.isPending}>
          <IconPlus size={17} stroke={2.2} aria-hidden />
          {number && Number.isInteger(n) && n > 0 ? `Add the ${batchLabel(n)}` : 'Add batch'}
        </Button>
      </form>
      {message && (
        <p className={`mt-2 font-sans text-[12.5px] font-semibold ${message.ok ? 'text-success' : 'text-danger'}`}>{message.text}</p>
      )}
    </Card>
  );
}

function BatchCard({ batch }: { batch: ApiBatch }) {
  const update = useUpdateBatchMutation();
  const del = useDeleteBatchMutation();
  const removeMod = useRemoveModeratorMutation();
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [number, setNumber] = useState(String(batch.number));
  const [year, setYear] = useState(batch.graduationYear ? String(batch.graduationYear) : '');
  const [error, setError] = useState<string | null>(null);
  const onError = (e: unknown) => setError(errorText(e));

  function saveEdit() {
    setError(null);
    update.mutate(
      { id: batch.id, number: Number(number), graduationYear: year ? Number(year) : null },
      { onSuccess: () => setEditing(false), onError },
    );
  }

  return (
    <Card className={`flex flex-col gap-3.5 p-[18px] ${batch.archived ? 'opacity-75' : ''}`}>
      <div className="flex items-start gap-3">
        <span className="sky-tile flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
          <IconSchool size={22} stroke={1.7} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          {editing ? (
            <div className="flex flex-wrap gap-2">
              <div className="w-20">
                <Input value={number} onChange={(e) => setNumber(e.target.value.replace(/\D/g, '').slice(0, 3))} aria-label="Batch number" className="py-2" />
              </div>
              <div className="w-28">
                <Input value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="Grad. year" aria-label="Graduation year" className="py-2" />
              </div>
              <Button className="px-4 py-2" onClick={saveEdit} disabled={!number || update.isPending}>Save</Button>
              <Button variant="ghost" className="px-3 py-2" onClick={() => setEditing(false)}>Cancel</Button>
            </div>
          ) : (
            <>
              <p className="font-display text-[17px] font-extrabold text-ink">
                {batch.label} {batch.archived && <Chip tone="gray" className="ml-1 align-middle">Archived</Chip>}
              </p>
              <p className="font-sans text-[12.5px] font-medium text-muted">
                {batch.graduationYear ? `Class of ${batch.graduationYear} · ` : ''}
                <AnimatedNumber value={batch.memberCount} /> {batch.memberCount === 1 ? 'member' : 'members'}
                {batch.pendingCount > 0 && <> · <span className="text-warn"><AnimatedNumber value={batch.pendingCount} /> waiting</span></>}
                {batch.openReports > 0 && <> · <span className="text-danger"><AnimatedNumber value={batch.openReports} /> reported</span></>}
              </p>
            </>
          )}
        </div>
        {!editing && (
          <div className="flex gap-0.5">
            <IconAction label="Edit number or year" onClick={() => setEditing(true)} icon={IconPencil} />
            <IconAction
              label={batch.archived ? 'Restore batch' : 'Archive batch'}
              onClick={() => update.mutate({ id: batch.id, archived: !batch.archived }, { onError })}
              icon={batch.archived ? IconArchiveOff : IconArchive}
            />
            {batch.canDelete && (
              <IconAction label="Delete batch" danger onClick={() => del.mutate(batch.id, { onError })} icon={IconTrash} />
            )}
          </div>
        )}
      </div>

      <div>
        <p className="mb-2 font-sans text-[11.5px] font-bold uppercase tracking-wide text-faint">Moderators</p>
        <div className="flex flex-wrap gap-2">
          {batch.moderators.length === 0 && <p className="font-sans text-[12.5px] font-medium text-muted">No moderator yet.</p>}
          {batch.moderators.map((m) => (
            <span key={m.id} className="inline-flex items-center gap-2 rounded-full border border-primary-tint bg-white/80 py-1 pl-1 pr-1.5">
              <PersonLink userId={m.id}><Avatar src={m.avatar} alt="" size={26} /></PersonLink>
              <span className="font-display text-[12.5px] font-bold text-ink"><PersonLink userId={m.id}>{m.name}</PersonLink></span>
              <button
                type="button"
                aria-label={`Remove ${m.name} as moderator`}
                title="Remove as moderator"
                disabled={removeMod.isPending}
                onClick={() => removeMod.mutate({ batchId: batch.id, userId: m.id }, { onError })}
                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-none bg-transparent text-faint transition hover:bg-danger-tint hover:text-danger"
              >
                <IconX size={14} stroke={2} aria-hidden />
              </button>
            </span>
          ))}
          {!batch.archived && !adding && (
            <Button variant="tint" className="rounded-full px-3 py-1.5 text-[12.5px]" onClick={() => setAdding(true)}>
              <IconShieldStar size={15} stroke={2} aria-hidden />
              Moderator
            </Button>
          )}
        </div>
        {adding && <AddModerator batch={batch} onDone={() => setAdding(false)} />}
      </div>
      {error && <p className="font-sans text-xs font-semibold text-danger">{error}</p>}
    </Card>
  );
}

function IconAction({ label, onClick, icon: Icon, danger = false }: { label: string; onClick: () => void; icon: typeof IconPencil; danger?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border-none bg-transparent text-muted transition ${danger ? 'hover:bg-danger-tint hover:text-danger' : 'hover:bg-primary-tint hover:text-primary-deep'}`}
    >
      <Icon size={17} stroke={1.8} aria-hidden />
    </button>
  );
}

/** Drop-down of the department's approved members — the batch's own members first. */
function AddModerator({ batch, onDone }: { batch: ApiBatch; onDone: () => void }) {
  const { data: candidates = [], isLoading } = useModeratorCandidatesQuery(batch.id);
  const add = useAddModeratorMutation();
  const [userId, setUserId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inBatch = candidates.filter((c) => c.inBatch);
  const others = candidates.filter((c) => !c.inBatch);

  return (
    <div className="mt-3 flex animate-fade-down flex-col gap-2 rounded-2xl border border-primary-tint bg-white/60 p-3">
      <div className="flex flex-wrap gap-2">
        <Select value={userId} onChange={(e) => setUserId(e.target.value)} aria-label="Choose a member" className="min-w-[220px] flex-1" disabled={isLoading}>
          <option value="">{isLoading ? 'Loading members…' : candidates.length === 0 ? 'No approved members to choose from' : 'Choose a member…'}</option>
          {inBatch.length > 0 && (
            <optgroup label={`In the ${batch.label}`}>
              {inBatch.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </optgroup>
          )}
          {others.length > 0 && (
            <optgroup label="Rest of the department">
              {others.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.batch ? ` (${c.batch})` : ' (no batch)'}
                </option>
              ))}
            </optgroup>
          )}
        </Select>
        <Button
          className="px-4 py-2"
          disabled={!userId || add.isPending}
          onClick={() =>
            add.mutate({ batchId: batch.id, userId }, { onSuccess: onDone, onError: (e) => setError(errorText(e)) })
          }
        >
          {add.isPending ? 'Adding…' : 'Make moderator'}
        </Button>
        <Button variant="ghost" className="px-3 py-2" onClick={onDone}>Cancel</Button>
      </div>
      <p className="font-sans text-[11.5px] font-medium text-muted">They'll get an email and can then approve sign-ups for this batch and look after its feed.</p>
      {error && <p className="font-sans text-xs font-semibold text-danger">{error}</p>}
    </div>
  );
}

function ModeratorActivity() {
  const { data: entries = [], isLoading } = useBatchActivityQuery();
  return (
    <Card className="p-5">
      <CardTitle>Batch and moderator activity</CardTitle>
      <p className="mb-3 font-sans text-[12.5px] font-medium text-muted">Everything your moderators did, and changes to batches.</p>
      {isLoading ? (
        <SkeletonList count={3} />
      ) : entries.length === 0 ? (
        <EmptyState>Nothing yet.</EmptyState>
      ) : (
        entries.map((e) => (
          <div key={e.id} className="border-t border-line py-2.5 first:border-t-0 first:pt-0">
            <p className="font-sans text-[13px] font-medium text-ink">
              <b className="font-display">{e.actor}</b>
              {e.actorIsModerator && <Chip tone="violet" className="mx-1 align-middle">Moderator</Chip>} {LABEL[e.action] ?? e.action}
              {e.target && <> <b className="font-display">{e.target}</b></>}
              {e.details && (e.action.startsWith('BATCH_') ? <b className="font-display"> {e.details}</b> : <span className="text-muted"> · {e.details}</span>)}
            </p>
            <p className="font-sans text-[11px] font-medium text-faint">{timeAgo(e.at)}</p>
          </div>
        ))
      )}
    </Card>
  );
}
