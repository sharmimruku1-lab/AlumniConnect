import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateBody } from '../../middleware/validateBody.js';
import {
  listConversationsHandler,
  listMessagesHandler,
  sendMessageHandler,
  startConversationHandler,
} from './messaging.controller.js';
import { sendMessageSchema, startConversationSchema } from './messaging.schema.js';

export const messagingRouter = Router();

messagingRouter.get('/conversations', requireAuth, asyncHandler(listConversationsHandler));
messagingRouter.post(
  '/conversations',
  requireAuth,
  validateBody(startConversationSchema),
  asyncHandler(startConversationHandler),
);
messagingRouter.get('/conversations/:id/messages', requireAuth, asyncHandler(listMessagesHandler));
messagingRouter.post(
  '/conversations/:id/messages',
  requireAuth,
  validateBody(sendMessageSchema),
  asyncHandler(sendMessageHandler),
);
