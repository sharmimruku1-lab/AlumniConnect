import * as repo from './notifications.repository.js';
import type { NotificationType } from './notifications.repository.js';

/**
 * Called directly from other modules' services (connections, jobs, feed) at
 * the point of the triggering action — see the schema comment on
 * `Notification` for why this isn't a generic event bus. Never throws: a
 * notification failing to write should never fail the action that
 * triggered it.
 */
export async function notify(userId: string, type: NotificationType, message: string, link?: string) {
  try {
    await repo.createNotification({ userId, type, message, link });
  } catch {
    // best-effort — swallow so a notification failure never breaks the caller's action
  }
}

export async function listNotifications(userId: string, input: { cursor?: string; limit: number }) {
  const { notifications, hasMore } = await repo.listNotifications({ userId, cursor: input.cursor, limit: input.limit });
  return {
    data: notifications,
    nextCursor: hasMore ? notifications[notifications.length - 1]!.id : null,
  };
}

export function countUnread(userId: string) {
  return repo.countUnread(userId);
}

export async function markRead(userId: string, ids: string[]) {
  if (ids.length === 0) return;
  await repo.markRead(userId, ids);
}

export async function markAllRead(userId: string) {
  await repo.markAllRead(userId);
}
