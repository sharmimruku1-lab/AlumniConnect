import { IconUserSearch } from '@tabler/icons-react';
import { PersonLink } from '@/components/PersonLink';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Avatar, Button, Card, EmptyState, Input, Select, PageHeader, SkeletonList } from '@/components/ui';
import { usePublicBatches, usePublicMeta } from '@/lib/publicApi';
import { useStartConversationMutation } from '@/features/messaging/messagingApi';
import { useSendConnectionRequestMutation } from '@/features/network/networkApi';
import { useSearchQuery } from './searchApi';

/** Module 10: find alumni by name, company, title, location or skill, filtered by department, batch and year. */
export function SearchScreen() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: meta } = usePublicMeta();
  const q = params.get('q') ?? '';
  const department = params.get('department') ?? '';
  const gradYear = params.get('gradYear') ?? '';
  const batchId = params.get('batchId') ?? '';
  // Batches belong to a department, so the batch filter appears once one is chosen.
  const { data: batches = [] } = usePublicBatches(department || undefined);

  const { data, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } = useSearchQuery({ q, department, gradYear, batchId });
  const connect = useSendConnectionRequestMutation();
  const startConversation = useStartConversationMutation();
  const people = data?.pages.flatMap((p) => p.data) ?? [];

  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === 'department') next.delete('batchId');
    setParams(next, { replace: true });
  }

  return (
    <>
      <PageHeader title="Search alumni" subtitle="Find people by name, company, title, skill or city." />
      <Card className="flex flex-wrap gap-2.5 p-4">
        <Input
          value={q}
          onChange={(e) => update('q', e.target.value)}
          placeholder="Try a name, Google, designer or Dhaka"
          aria-label="Search alumni"
          className="min-w-[220px] flex-1"
        />
        <Select value={department} onChange={(e) => update('department', e.target.value)} aria-label="Department" className="w-auto">
          <option value="">All departments</option>
          {(meta?.departments ?? []).map((d) => (
            <option key={d}>{d}</option>
          ))}
        </Select>
        {department && batches.length > 0 && (
          <Select value={batchId} onChange={(e) => update('batchId', e.target.value)} aria-label="Batch" className="w-auto animate-fade-in">
            <option value="">All batches</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>{b.label}</option>
            ))}
          </Select>
        )}
        <Select value={gradYear} onChange={(e) => update('gradYear', e.target.value)} aria-label="Graduation year" className="w-auto">
          <option value="">Any year</option>
          {(meta?.gradYears ?? []).map((y) => (
            <option key={y} value={y}>Class of {y}</option>
          ))}
        </Select>
      </Card>

      {isLoading ? (
        <SkeletonList variant="card" count={6} />
      ) : people.length === 0 ? (
        <EmptyState icon={IconUserSearch}>No alumni match that search. Try fewer words or another filter.</EmptyState>
      ) : (
        <div className="stagger grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3.5">
          {people.map((p) => (
            <div key={p.id} className="lift flex flex-col items-center glass-card rounded-[18px] p-[18px] text-center">
              <PersonLink userId={p.id}><Avatar src={p.avatar} alt={p.name} size={64} /></PersonLink>
              <p className="mt-2.5 font-display text-sm font-bold text-ink"><PersonLink userId={p.id}>{p.name}</PersonLink></p>
              <p className="mt-0.5 font-sans text-[12.5px] font-medium text-muted">{p.title}</p>
              <p className="mt-0.5 font-sans text-[11.5px] font-medium text-faint">
                {[p.department, p.batch, `Class of ${p.gradYear}`].filter(Boolean).join(' · ')}
              </p>
              {p.status === 'connected' ? (
                <Button
                  variant="secondary"
                  className="mt-3 w-full py-2"
                  onClick={() =>
                    startConversation.mutate(p.id, { onSuccess: (r) => navigate(`/app/messages?c=${r.data.id}`) })
                  }
                >
                  Message
                </Button>
              ) : (
                <Button
                  className="mt-3 w-full py-2"
                  disabled={p.status !== 'none' || connect.isPending}
                  onClick={() => connect.mutate(p.id, { onSuccess: () => queryClient.invalidateQueries({ queryKey: ['search'] }) })}
                >
                  {p.status === 'requested' ? 'Requested' : p.status === 'incoming' ? 'Respond in Network' : 'Connect'}
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      {hasNextPage && (
        <Button variant="secondary" className="self-center px-6 py-2.5" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
          {isFetchingNextPage ? 'Loading…' : 'Load more'}
        </Button>
      )}
    </>
  );
}
