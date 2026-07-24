import type { Request, Response } from 'express';
import * as notificationsService from './notifications.service.js';
import type { ListNotificationsQueryInput, MarkReadInput } from './notifications.schema.js';
import { listNotificationsQuerySchema } from './notifications.schema.js';

export async function listNotificationsHandler(req: Request, res: Response) {
  const query = listNotificationsQuerySchema.parse(req.query) as ListNotificationsQueryInput;
  const result = await notificationsService.listNotifications(req.user!.sub, query);
  const unreadCount = await notificationsService.countUnread(req.user!.sub);
  res.status(200).json({
    data: result.data,
    pageInfo: { nextCursor: result.nextCursor, hasMore: !!result.nextCursor },
    unreadCount,
  });
}

export async function markReadHandler(req: Request, res: Response) {
  const { ids, all } = req.body as MarkReadInput;
  if (all) {
    await notificationsService.markAllRead(req.user!.sub);
  } else {
    await notificationsService.markRead(req.user!.sub, ids ?? []);
  }
  res.status(204).send();
}
