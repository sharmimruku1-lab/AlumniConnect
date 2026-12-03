import type { ReactNode } from 'react';
import { Avatar } from '@/components/ui';

export function PersonCard({
  person,
  children,
}: {
  person: { avatar: string; name: string; title: string; department: string; gradYear: string };
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-[14px] border border-line bg-surface p-[18px] text-center">
      <Avatar src={person.avatar} alt={person.name} size={64} />
      <p className="mt-2.5 font-display text-sm font-bold text-ink">{person.name}</p>
      <p className="mt-0.5 font-sans text-[12.5px] font-medium text-muted">{person.title || 'No title set'}</p>
      <p className="mt-0.5 font-sans text-[11.5px] font-medium text-faint">
        {person.department} · {person.gradYear}
      </p>
      {children}
    </div>
  );
}
