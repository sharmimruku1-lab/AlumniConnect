import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, ensureUniversity, flushRedis, truncateAll } from './helpers.js';

const agent = buildAgent();

describe('login rate limiting', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('blocks the 6th login attempt against the same email within the window', async () => {
    // Note: this also exercises the per-IP limiter (both apply to every
    // request from this test's single supertest agent/IP), so what actually
    // trips first is whichever limit is reached — both are set to 5, so the
    // 6th attempt is blocked either way. The per-email counter is verified
    // directly below to isolate it from the per-IP behavior.
    for (let i = 0; i < 5; i++) {
      const res = await agent
        .post('/api/v1/auth/login')
        .send({ email: 'rate-limited@diu.edu.bd', password: 'wrong' });
      expect(res.status).toBe(401);
    }

    const sixth = await agent
      .post('/api/v1/auth/login')
      .send({ email: 'rate-limited@diu.edu.bd', password: 'wrong' });
    expect(sixth.status).toBe(429);
  });

  it('per-email counter itself trips independent of the IP limiter', async () => {
    const { checkLoginEmailRateLimit } = await import('../src/middleware/rateLimiters.js');
    for (let i = 0; i < 5; i++) {
      await checkLoginEmailRateLimit('direct-check@diu.edu.bd');
    }
    await expect(checkLoginEmailRateLimit('direct-check@diu.edu.bd')).rejects.toThrow(/too many/i);
  });
});
