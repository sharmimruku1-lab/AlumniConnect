import type { IncomingMessage, ServerResponse } from 'node:http';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { pinoHttp } from 'pino-http';
import { env } from './platform/config/env.js';
import { logger } from './platform/logger/index.js';
import { errorHandler } from './platform/errors/errorHandler.js';
import { approvalGate } from './middleware/approvalGate.js';
import { requestId } from './middleware/requestId.js';
import { healthRouter } from './health/health.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { usersRouter } from './modules/users/users.routes.js';
import { careerRouter } from './modules/users/career.routes.js';
import { skillsRouter } from './modules/users/skills.routes.js';
import { connectionsRouter } from './modules/network/connections.routes.js';
import { communitiesRouter } from './modules/feed/communities.routes.js';
import { postsRouter } from './modules/feed/posts.routes.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { jobsRouter } from './modules/jobs/jobs.routes.js';
import { eventsRouter } from './modules/events/events.routes.js';
import { notificationsRouter } from './modules/notifications/notifications.routes.js';
import { messagingRouter } from './modules/messaging/messaging.routes.js';
import { publicRouter } from './modules/public/public.routes.js';
import { searchRouter } from './modules/search/search.routes.js';
import { emailRouter } from './modules/email/email.routes.js';
import { batchesRouter } from './modules/batches/batches.routes.js';

export function createApp() {
  const app = express();

  app.use(requestId);
  app.use(
    pinoHttp({
      logger,
      genReqId: (_req: IncomingMessage, res: ServerResponse) =>
        (res as express.Response).locals.requestId as string,
      customLogLevel: (_req: IncomingMessage, res: ServerResponse, err?: Error) => {
        if (err || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
    }),
  );
  app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
  app.use(express.json());
  app.use(cookieParser());

  app.use(healthRouter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1', approvalGate);
  app.use('/api/v1', usersRouter);
  app.use('/api/v1', careerRouter);
  app.use('/api/v1', skillsRouter);
  app.use('/api/v1', connectionsRouter);
  app.use('/api/v1', communitiesRouter);
  app.use('/api/v1', postsRouter);
  app.use('/api/v1', adminRouter);
  app.use('/api/v1', batchesRouter);
  app.use('/api/v1', jobsRouter);
  app.use('/api/v1', eventsRouter);
  app.use('/api/v1', notificationsRouter);
  app.use('/api/v1', messagingRouter);
  app.use('/api/v1', publicRouter);
  app.use('/api/v1', searchRouter);
  app.use('/api/v1', emailRouter);

  app.use((_req, res) => {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: 'Route not found', requestId: res.locals.requestId },
    });
  });

  app.use(errorHandler);

  return app;
}
