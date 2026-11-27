import { AnimatedNumber } from '@/components/AnimatedNumber';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconBell, IconBellCheck } from '@tabler/icons-react';
import { EmptyState } from '@/components/ui';
import { cn } from '@/lib/cn';
import { timeAgo } from '@/lib/timeAgo';
import { useMarkNotificationsReadMutation, useNotificationsQuery } from './notificationsApi';

export function NotificationsBell() {
  const navigate = useNavigate();
  const { data } = useNotificationsQuery();
  const markRead = useMarkNotificationsReadMutation();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const notifications = data?.data ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  function handleToggle() {
    setOpen((v) => !v);
  }

  function handleNotificationClick(id: string, link: string | null) {
    markRead.mutate({ ids: [id] });
    setOpen(false);
    if (link) navigate(link);
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={handleToggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Notifications"
        className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/80 bg-white/60 text-ink transition hover:bg-white"
      >
        <IconBell size={20} stroke={1.8} aria-hidden />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex animate-pop h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 font-sans text-[10px] font-bold text-white ring-2 ring-white">
            {unreadCount > 9 ? '9+' : <AnimatedNumber value={unreadCount} />}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="glass-strong absolute right-0 top-[50px] z-30 origin-top-right animate-scale-in max-h-[440px] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-[18px] p-1.5"
        >
          <div className="flex items-center justify-between px-3 py-2">
            <p className="font-display text-[14px] font-extrabold text-ink">Notifications</p>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markRead.mutate({ all: true })}
                className="cursor-pointer border-none bg-transparent font-sans text-xs font-bold text-primary-dark"
              >
                Mark all read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <EmptyState icon={IconBellCheck}>You're all caught up.</EmptyState>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => handleNotificationClick(n.id, n.link)}
                className={cn(
                  'relative mb-0.5 block w-full cursor-pointer rounded-xl border-none px-3 py-2.5 pl-6 text-left transition hover:bg-primary-tint/70',
                  n.readAt ? 'bg-transparent' : 'bg-primary-tint/60',
                )}
              >
                {!n.readAt && <span className="absolute left-2.5 top-4 h-2 w-2 rounded-full bg-primary" aria-label="Unread" />}
                <p className="font-sans text-[13px] font-medium text-ink">{n.message}</p>
                <p className="mt-0.5 font-sans text-[11px] font-medium text-faint">{timeAgo(n.createdAt)}</p>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
