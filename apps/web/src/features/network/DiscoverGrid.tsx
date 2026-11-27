import { PersonLink } from '@/components/PersonLink';
import { Avatar, Button, EmptyState, SkeletonList } from '@/components/ui';
import { IconUserSearch } from '@tabler/icons-react';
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
  const { data, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } = useDiscoverQuery();
  const sendRequest = useSendConnectionRequestMutation();

  const people = data?.pages.flatMap((page) => page.data) ?? [];

  if (isLoading) return <SkeletonList variant="card" count={6} />;
  if (people.length === 0) return <EmptyState icon={IconUserSearch}>No one new to discover yet. Check back as more alumni join.</EmptyState>;

  return (
    <div className="flex flex-col gap-4">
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
                {p.department} · {p.gradYear}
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
