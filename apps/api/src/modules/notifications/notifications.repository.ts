import { prisma } from '../../platform/prisma/client.js';

export type NotificationType =
  | 'CONNECTION_REQUEST'
  | 'CONNECTION_ACCEPTED'
  | 'REFERRAL_REQUEST'
  | 'POST_COMMENT'
  | 'NEW_MESSAGE'
  | 'MODERATOR_UPDATE';

export function createNotification(data: { userId: string; type: NotificationType; message: string; link?: string }) {
  return prisma.notification.create({ data });
}

export async function listNotifications(params: { userId: string; cursor?: string; limit: number }) {
  const notifications = await prisma.notification.findMany({
    where: { userId: params.userId },
    orderBy: { createdAt: 'desc' },
    take: params.limit + 1,
    ...(params.cursor ? { cursor: { id: params.cursor }, skip: 1 } : {}),
  });
  const hasMore = notifications.length > params.limit;
  return { notifications: hasMore ? notifications.slice(0, params.limit) : notifications, hasMore };
}

export function countUnread(userId: string) {
  return prisma.notification.count({ where: { userId, readAt: null } });
}

export function markRead(userId: string, ids: string[]) {
  return prisma.notification.updateMany({
    where: { userId, id: { in: ids }, readAt: null },
    data: { readAt: new Date() },
  });
}

export function markAllRead(userId: string) {
  return prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
}
