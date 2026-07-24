import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
        className="relative flex min-w-[56px] flex-col items-center gap-0.5 rounded-[9px] px-3.5 py-2 text-[17px] hover:bg-canvas"
      >
        🔔
        {unreadCount > 0 && (
          <span className="absolute right-2.5 top-1 flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-danger px-1 font-display text-[9px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[46px] z-30 max-h-[420px] w-80 overflow-y-auto rounded-xl border border-line bg-surface py-1 shadow-lg"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <p className="font-display text-[13px] font-bold text-ink">Notifications</p>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markRead.mutate({ all: true })}
                className="cursor-pointer border-none bg-transparent font-sans text-xs font-bold text-primary"
              >
                Mark all read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <EmptyState>You're all caught up.</EmptyState>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => handleNotificationClick(n.id, n.link)}
                className={cn(
                  'block w-full cursor-pointer border-b border-line px-4 py-2.5 text-left last:border-b-0 hover:bg-canvas',
                  !n.readAt && 'bg-primary-tint',
                )}
              >
                <p className="font-sans text-[12.5px] font-medium text-ink">{n.message}</p>
                <p className="mt-0.5 font-sans text-[11px] font-medium text-faint">{timeAgo(n.createdAt)}</p>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
