import { IconUsersGroup } from '@tabler/icons-react';
import { PersonLink } from '@/components/PersonLink';
import { useNavigate } from 'react-router-dom';
import { Avatar, Button, Card, EmptyState, SkeletonList } from '@/components/ui';
import { useStartConversationMutation } from '@/features/messaging/messagingApi';
import { useConnectionsQuery } from './networkApi';

export function ConnectionsGrid() {
  const navigate = useNavigate();
  const { data: connections = [], isLoading } = useConnectionsQuery();
  const startConversation = useStartConversationMutation();

  if (isLoading) return <SkeletonList variant="card" count={3} />;
  if (connections.length === 0) return <EmptyState icon={IconUsersGroup}>No connections yet. Find classmates in Discover and say hello.</EmptyState>;

  function handleMessage(userId: string) {
    startConversation.mutate(userId, {
      onSuccess: (res) => navigate(`/app/messages?c=${res.data.id}`),
    });
  }

  return (
    <div className="stagger grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3.5">
      {connections.map((c) => (
        <Card key={c.id} interactive className="flex items-center gap-3 p-4">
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
