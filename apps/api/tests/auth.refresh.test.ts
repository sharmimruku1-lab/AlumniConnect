import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, ensureUniversity, flushRedis, registerVerifiedUser, truncateAll } from './helpers.js';

const agent = buildAgent();

const payload = {
  name: 'Refresh User',
  email: 'refresh.user@diu.edu.bd',
  department: 'Computer Science',
  gradYear: '2020',
  password: 'password123',
};

describe('POST /api/v1/auth/refresh', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('rotates the refresh token and mints a new access token', async () => {
    const { refreshCookie } = await registerVerifiedUser(agent, payload);

    const res = await agent.post('/api/v1/auth/refresh').set('Cookie', refreshCookie);
    expect(res.status).toBe(200);
    expect(typeof res.body.data.accessToken).toBe('string');

    const newCookie = (res.headers['set-cookie'] as unknown as string[]).find((c) =>
      c.startsWith('refreshToken='),
    )!;
    expect(newCookie).not.toBe(refreshCookie);
  });

  it('rejects a replayed (already-rotated-away) refresh token', async () => {
    const { refreshCookie } = await registerVerifiedUser(agent, payload);

    // First use rotates the token away.
    await agent.post('/api/v1/auth/refresh').set('Cookie', refreshCookie);

    // Replaying the now-stale original cookie must fail.
    const replay = await agent.post('/api/v1/auth/refresh').set('Cookie', refreshCookie);
    expect(replay.status).toBe(401);
    expect(replay.body.error.message).toMatch(/reuse detected/i);
  });

  it('revokes the ENTIRE token family on reuse, not just the replayed token', async () => {
    const { refreshCookie } = await registerVerifiedUser(agent, payload);

    const firstRotation = await agent.post('/api/v1/auth/refresh').set('Cookie', refreshCookie);
    const rotatedCookie = (firstRotation.headers['set-cookie'] as unknown as string[]).find((c) =>
      c.startsWith('refreshToken='),
    )!;

    // Replay the stale original — triggers family revocation.
    await agent.post('/api/v1/auth/refresh').set('Cookie', refreshCookie);

    // The token that WAS valid (issued by the first legitimate rotation) must
    // now also be rejected, proving the whole family was revoked rather than
    // just the single replayed token.
    const afterRevocation = await agent.post('/api/v1/auth/refresh').set('Cookie', rotatedCookie);
    expect(afterRevocation.status).toBe(401);
  });

  it('rejects a refresh call with no cookie at all', async () => {
    const res = await agent.post('/api/v1/auth/refresh');
    expect(res.status).toBe(401);
  });
});
