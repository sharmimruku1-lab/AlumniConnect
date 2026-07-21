import { Avatar, Button, Card, EmptyState } from '@/components/ui';
import { useAppStore } from '@/stores/useAppStore';

export function RequestsList() {
  const requests = useAppStore((s) => s.requests);
  const acceptRequest = useAppStore((s) => s.acceptRequest);
  const declineRequest = useAppStore((s) => s.declineRequest);

  if (requests.length === 0) {
    return <EmptyState>No pending requests 🎉</EmptyState>;
  }

  return (
    <div className="flex flex-col gap-2.5">
      {requests.map((r) => (
        <Card key={r.id} className="flex items-center gap-3 px-4 py-3.5">
          <Avatar src={r.avatar} alt={r.name} size={48} />
          <div className="flex-1">
            <p className="font-display text-sm font-bold text-ink">{r.name}</p>
            <p className="font-sans text-[12.5px] font-medium text-muted">
              {r.title} · {r.mutual} mutual connections
            </p>
          </div>
          <Button variant="secondary" className="px-3.5 py-2" onClick={() => declineRequest(r.id)}>
            Decline
          </Button>
          <Button variant="primary" className="px-3.5 py-2" onClick={() => acceptRequest(r.id)}>
            Accept
          </Button>
        </Card>
      ))}
    </div>
  );
}
