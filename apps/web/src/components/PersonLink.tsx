import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/stores/useAuthStore';

/** Makes a name/avatar open that person's profile (your own id goes to your own, editable profile). */
export function PersonLink({
  userId,
  children,
  className,
}: {
  userId: string;
  children: ReactNode;
  className?: string;
}) {
  const myId = useAuthStore((s) => s.user?.id);
  return (
    <Link
      to={userId === myId ? '/app/profile' : `/app/profile/${userId}`}
      className={cn('hover:text-primary hover:underline', className)}
    >
      {children}
    </Link>
  );
}
