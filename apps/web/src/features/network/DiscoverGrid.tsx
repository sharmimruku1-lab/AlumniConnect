import { useState } from 'react';
import { PersonLink } from '@/components/PersonLink';
import { Avatar, Button, Card, EmptyState, Select, SkeletonList } from '@/components/ui';
import { IconUserSearch } from '@tabler/icons-react';
import { usePublicBatches, usePublicMeta } from '@/lib/publicApi';
import { cn } from '@/lib/cn';
import type { ConnectionStatus } from '@/types';
import { useDiscoverQuery, useSendConnectionRequestMutation } from './networkApi';

const STATUS_STYLE: Record<ConnectionStatus, { label: string; classes: string; disabled: boolean }> = {
  none: { label: 'Connect', classes: 'btn-primary', disabled: false },
  requested: { label: 'Requested', classes: 'border border-primary-tint bg-white/70 text-muted', disabled: true },
  incoming: { label: 'Respond in Requests', classes: 'border border-primary-tint bg-white/70 text-muted', disabled: true },
  connected: {
    label: 'Connected',
    classes: 'border border-success-line bg-success-tint text-[#047857]',
    disabled: true,
  },
};

export function DiscoverGrid() {
  const { data: meta } = usePublicMeta();
  const [department, setDepartment] = useState('');
  const [gradYear, setGradYear] = useState('');
  const [batchId, setBatchId] = useState('');
  const { data: batches = [] } = usePublicBatches(department || undefined);
  const { data, isLoading, isError, hasNextPage, fetchNextPage, isFetchingNextPage } = useDiscoverQuery({
    department,
    gradYear,
    batchId,
  });
  const sendRequest = useSendConnectionRequestMutation();

  const people = data?.pages.flatMap((page) => page.data) ?? [];
  const filtered = department !== '' || gradYear !== '' || batchId !== '';

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-wrap gap-2.5 p-4">
        <Select
          value={department}
          onChange={(e) => {
            setDepartment(e.target.value);
            setBatchId('');
          }}
          aria-label="Department"
          className="w-auto min-w-[180px] flex-1"
        >
          <option value="">All departments</option>
          {(meta?.departments ?? []).map((name) => (
            <option key={name}>{name}</option>
          ))}
        </Select>
        {department && batches.length > 0 && (
          <Select value={batchId} onChange={(e) => setBatchId(e.target.value)} aria-label="Batch" className="w-auto min-w-[140px] animate-fade-in">
            <option value="">All batches</option>
            {batches.map((batch) => (
              <option key={batch.id} value={batch.id}>
                {batch.label}
              </option>
            ))}
          </Select>
        )}
        <Select value={gradYear} onChange={(e) => setGradYear(e.target.value)} aria-label="Graduation year" className="w-auto min-w-[140px]">
          <option value="">Any year</option>
          {(meta?.gradYears ?? []).map((year) => (
            <option key={year} value={year}>
              Class of {year}
            </option>
          ))}
        </Select>
      </Card>

      {isLoading ? (
        <SkeletonList variant="card" count={6} />
      ) : isError ? (
        <EmptyState icon={IconUserSearch}>Couldn&apos;t load alumni. Try again.</EmptyState>
      ) : people.length === 0 ? (
        <EmptyState icon={IconUserSearch}>
          {filtered
            ? 'No alumni match this department and batch.'
            : 'No one new to discover yet. Check back as more alumni join.'}
        </EmptyState>
      ) : (
        <div className="stagger grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3.5">
          {people.map((p) => {
            const status = STATUS_STYLE[p.status];
            return (
              <div
                key={p.id}
                className="lift flex flex-col items-center glass-card rounded-[18px] p-[18px] text-center"
              >
                <PersonLink userId={p.id}><Avatar src={p.avatar} alt={p.name} size={64} /></PersonLink>
                <p className="mt-2.5 font-display text-sm font-bold text-ink"><PersonLink userId={p.id}>{p.name}</PersonLink></p>
                <p className="mt-0.5 font-sans text-[12.5px] font-medium text-muted">{p.title}</p>
                <p className="mt-0.5 font-sans text-[11.5px] font-medium text-faint">
                  {p.department}
                  {p.batch ? ` · ${p.batch}` : ''} · Class of {p.gradYear}
                </p>
                <button
                  type="button"
                  disabled={status.disabled || sendRequest.isPending}
                  onClick={() => sendRequest.mutate(p.id)}
                  className={cn(
                    'mt-3 w-full cursor-pointer rounded-lg border-none py-2 font-display text-[12.5px] font-bold transition disabled:cursor-not-allowed',
                    status.classes,
                  )}
                >
                  {status.label}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {hasNextPage && (
        <Button
          variant="secondary"
          className="self-center px-6 py-2.5"
          onClick={() => fetchNextPage()}
          disabled={isFetchingNextPage}
        >
          {isFetchingNextPage ? 'Loading…' : 'Load more'}
        </Button>
      )}
    </div>
  );
}
