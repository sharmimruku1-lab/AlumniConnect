import { Avatar, Card } from '@/components/ui';
import { useAppStore } from '@/stores/useAppStore';

export function ConnectionsGrid() {
  const connections = useAppStore((s) => s.connections);

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3.5">
      {connections.map((c, i) => (
        <Card key={i} className="flex items-center gap-3 p-4">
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
