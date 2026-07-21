import { Avatar } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useAppStore } from '@/stores/useAppStore';
import type { ConnectionStatus } from '@/types';

const STATUS_STYLE: Record<ConnectionStatus, { label: string; classes: string }> = {
  none: { label: 'Connect', classes: 'bg-primary text-white hover:bg-primary-dark' },
  requested: { label: 'Requested', classes: 'border-[1.5px] border-line bg-canvas text-muted' },
  connected: { label: 'Connected ✓', classes: 'border-[1.5px] border-success-line bg-success-tint text-success' },
};

export function DiscoverGrid() {
  const people = useAppStore((s) => s.discoverPeople);
  const requestConnection = useAppStore((s) => s.requestConnection);

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3.5">
      {people.map((p) => {
        const status = STATUS_STYLE[p.status];
        return (
          <div
            key={p.id}
            className="flex flex-col items-center rounded-[14px] border border-line bg-surface p-[18px] text-center"
          >
            <Avatar src={p.avatar} alt={p.name} size={64} />
            <p className="mt-2.5 font-display text-sm font-bold text-ink">{p.name}</p>
            <p className="mt-0.5 font-sans text-[12.5px] font-medium text-muted">{p.title}</p>
            <p className="mt-0.5 font-sans text-[11.5px] font-medium text-faint">
              {p.department} · {p.gradYear}
            </p>
            <button
              type="button"
              disabled={p.status !== 'none'}
              onClick={() => requestConnection(p.id)}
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
  );
}
