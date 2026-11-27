import { CountLabel } from '@/components/AnimatedNumber';
import { IconInbox } from '@tabler/icons-react';
import { PersonLink } from '@/components/PersonLink';
import { Avatar, Button, Card, EmptyState, SkeletonList } from '@/components/ui';
import { useConnectionRequestsQuery, useRespondToRequestMutation } from './networkApi';

export function RequestsList() {
  const { data: requests = [], isLoading } = useConnectionRequestsQuery();
  const respond = useRespondToRequestMutation();

  if (isLoading) return <SkeletonList count={2} />;
  if (requests.length === 0) {
    return <EmptyState icon={IconInbox}>No requests waiting. When someone wants to connect, it shows up here.</EmptyState>;
  }

  return (
    <div className="stagger flex flex-col gap-2.5">
      {requests.map((r) => (
        <Card key={r.connectionId} className="flex items-center gap-3 px-4 py-3.5">
          <PersonLink userId={r.id}><Avatar src={r.avatar} alt={r.name} size={48} /></PersonLink>
          <div className="flex-1">
            <p className="font-display text-sm font-bold text-ink"><PersonLink userId={r.id}>{r.name}</PersonLink></p>
            <p className="font-sans text-[12.5px] font-medium text-muted">
              {r.title} · <CountLabel value={r.mutual} one="mutual connection" many="mutual connections" />
            </p>
          </div>
          <Button
            variant="secondary"
            className="px-3.5 py-2"
            disabled={respond.isPending}
            onClick={() => respond.mutate({ connectionId: r.connectionId, status: 'REJECTED' })}
          >
            Decline
          </Button>
          <Button
            variant="primary"
            className="px-3.5 py-2"
            disabled={respond.isPending}
            onClick={() => respond.mutate({ connectionId: r.connectionId, status: 'ACCEPTED' })}
          >
            Accept
          </Button>
        </Card>
      ))}
    </div>
  );
}
