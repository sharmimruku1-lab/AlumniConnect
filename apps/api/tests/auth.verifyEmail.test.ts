import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, ensureUniversity, flushRedis, registerAndCaptureCode, truncateAll } from './helpers.js';

const agent = buildAgent();

const payload = {
  name: 'Verify User',
  email: 'verify.user@diu.edu.bd',
  department: 'Design',
  gradYear: '2023',
  password: 'password123',
};

describe('POST /api/v1/auth/verify-email', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('verifies with the correct code, sets a refresh cookie, and returns an access token', async () => {
    const { email, code } = await registerAndCaptureCode(agent, payload);
    const res = await agent.post('/api/v1/auth/verify-email').send({ email, code });

    expect(res.status).toBe(200);
    expect(res.body.data.user.status).toBe('EMAIL_VERIFIED');
    expect(typeof res.body.data.accessToken).toBe('string');
    const setCookie = res.headers['set-cookie'] as unknown as string[];
    expect(setCookie.some((c) => c.startsWith('refreshToken=') && c.includes('HttpOnly'))).toBe(true);

    const user = await prisma.user.findUnique({ where: { email } });
    expect(user?.status).toBe('EMAIL_VERIFIED');
  });

  it('rejects an incorrect code and increments attempts', async () => {
    const { email } = await registerAndCaptureCode(agent, payload);
    const res = await agent.post('/api/v1/auth/verify-email').send({ email, code: '000000' });
    expect(res.status).toBe(401);

    const user = await prisma.user.findUnique({ where: { email } });
    const verification = await prisma.emailVerification.findUnique({ where: { userId: user!.id } });
    expect(verification?.attempts).toBe(1);
  });

  it('rejects a code after it has expired', async () => {
    const { email, code } = await registerAndCaptureCode(agent, payload);
    const user = await prisma.user.findUnique({ where: { email } });
    await prisma.emailVerification.update({
      where: { userId: user!.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const res = await agent.post('/api/v1/auth/verify-email').send({ email, code });
    expect(res.status).toBe(401);
  });

  it('rejects re-verifying an already-verified user (code was deleted on success)', async () => {
    const { email, code } = await registerAndCaptureCode(agent, payload);
    await agent.post('/api/v1/auth/verify-email').send({ email, code });

    const res = await agent.post('/api/v1/auth/verify-email').send({ email, code });
    expect(res.status).toBe(401);
  });
});
