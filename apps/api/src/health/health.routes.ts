import { Router } from 'express';
import { prisma } from '../platform/prisma/client.js';
import { redis } from '../platform/redis/client.js';

export const healthRouter = Router();

healthRouter.get('/health', async (_req, res) => {
  const [postgres, redisOk] = await Promise.all([
    prisma
      .$queryRaw`SELECT 1`
      .then(() => true)
      .catch(() => false),
    redis
      .ping()
      .then((reply: string) => reply === 'PONG')
      .catch(() => false),
  ]);

  const healthy = postgres && redisOk;
  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    checks: { postgres, redis: redisOk },
  });
});
