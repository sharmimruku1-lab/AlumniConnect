import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateBody } from '../../middleware/validateBody.js';
import {
  discoverHandler,
  listConnectionsHandler,
  listRequestsHandler,
  removeConnectionHandler,
  respondRequestHandler,
  sendRequestHandler,
} from './connections.controller.js';
import { respondConnectionRequestSchema, sendConnectionRequestSchema } from './connections.schema.js';

export const connectionsRouter = Router();

connectionsRouter.get('/discover', requireAuth, asyncHandler(discoverHandler));
connectionsRouter.get('/me/connections', requireAuth, asyncHandler(listConnectionsHandler));
connectionsRouter.get('/me/connection-requests', requireAuth, asyncHandler(listRequestsHandler));
connectionsRouter.post(
  '/connections',
  requireAuth,
  validateBody(sendConnectionRequestSchema),
  asyncHandler(sendRequestHandler),
);
connectionsRouter.patch(
  '/connections/:id',
  requireAuth,
  validateBody(respondConnectionRequestSchema),
  asyncHandler(respondRequestHandler),
);
connectionsRouter.delete('/connections/:id', requireAuth, asyncHandler(removeConnectionHandler));
