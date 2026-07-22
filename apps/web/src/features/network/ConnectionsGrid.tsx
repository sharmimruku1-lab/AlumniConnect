import { Avatar, Card, EmptyState } from '@/components/ui';
import { useConnectionsQuery } from './networkApi';

export function ConnectionsGrid() {
  const { data: connections = [], isLoading } = useConnectionsQuery();

  if (isLoading) return <EmptyState>Loading…</EmptyState>;
  if (connections.length === 0) return <EmptyState>No connections yet — start in Discover.</EmptyState>;

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3.5">
      {connections.map((c) => (
        <Card key={c.id} className="flex items-center gap-3 p-4">
          <Avatar src={c.avatar} alt={c.name} size={48} />
          <div>
            <p className="font-display text-[13.5px] font-bold text-ink">{c.name}</p>
            <p className="font-sans text-xs font-medium text-muted">{c.title}</p>
          </div>
        </Card>
      ))}
    </div>
  );
}
