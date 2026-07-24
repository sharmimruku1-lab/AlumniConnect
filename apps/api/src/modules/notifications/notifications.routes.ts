import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateBody } from '../../middleware/validateBody.js';
import { listNotificationsHandler, markReadHandler } from './notifications.controller.js';
import { markReadSchema } from './notifications.schema.js';

export const notificationsRouter = Router();

notificationsRouter.get('/notifications', requireAuth, asyncHandler(listNotificationsHandler));
notificationsRouter.post('/notifications/read', requireAuth, validateBody(markReadSchema), asyncHandler(markReadHandler));
