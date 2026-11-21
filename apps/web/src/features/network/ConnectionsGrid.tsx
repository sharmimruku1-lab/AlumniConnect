import { PersonLink } from '@/components/PersonLink';
import { useNavigate } from 'react-router-dom';
import { Avatar, Button, Card, EmptyState } from '@/components/ui';
import { useStartConversationMutation } from '@/features/messaging/messagingApi';
import { useConnectionsQuery } from './networkApi';

export function ConnectionsGrid() {
  const navigate = useNavigate();
  const { data: connections = [], isLoading } = useConnectionsQuery();
  const startConversation = useStartConversationMutation();

  if (isLoading) return <EmptyState>Loading…</EmptyState>;
  if (connections.length === 0) return <EmptyState>No connections yet — start in Discover.</EmptyState>;

  function handleMessage(userId: string) {
    startConversation.mutate(userId, {
      onSuccess: (res) => navigate(`/app/messages?c=${res.data.id}`),
    });
  }

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3.5">
      {connections.map((c) => (
        <Card key={c.id} className="flex items-center gap-3 p-4">
          <PersonLink userId={c.id}><Avatar src={c.avatar} alt={c.name} size={48} /></PersonLink>
          <div className="flex-1">
            <p className="font-display text-[13.5px] font-bold text-ink"><PersonLink userId={c.id}>{c.name}</PersonLink></p>
            <p className="font-sans text-xs font-medium text-muted">{c.title}</p>
          </div>
          <Button
            variant="secondary"
            className="px-3 py-1.5"
            onClick={() => handleMessage(c.id)}
            disabled={startConversation.isPending}
          >
            Message
          </Button>
        </Card>
      ))}
    </div>
  );
}
