import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, ensureUniversity, flushRedis, registerAndCaptureCode, truncateAll } from './helpers.js';

const agent = buildAgent();

const payload = {
  name: 'Login User',
  email: 'login.user@diu.edu.bd',
  department: 'Business',
  gradYear: '2021',
  password: 'password123',
};

describe('POST /api/v1/auth/login', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('logs in successfully after verification', async () => {
    const { email, code } = await registerAndCaptureCode(agent, payload);
    await agent.post('/api/v1/auth/verify-email').send({ email, code });

    const res = await agent.post('/api/v1/auth/login').send({ email, password: payload.password });
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(email);
    expect(typeof res.body.data.accessToken).toBe('string');
  });

  it('blocks login before email verification', async () => {
    const { email } = await registerAndCaptureCode(agent, payload);
    const res = await agent.post('/api/v1/auth/login').send({ email, password: payload.password });
    expect(res.status).toBe(401);
    expect(res.body.error.message).toMatch(/verify/i);
  });

  it('rejects the wrong password with a generic message', async () => {
    const { email, code } = await registerAndCaptureCode(agent, payload);
    await agent.post('/api/v1/auth/verify-email').send({ email, code });

    const res = await agent.post('/api/v1/auth/login').send({ email, password: 'wrong-password' });
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Invalid email or password');
  });

  it('rejects an unknown email with the SAME generic message as a wrong password', async () => {
    const wrongPasswordRes = await agent
      .post('/api/v1/auth/login')
      .send({ email: 'never.registered@diu.edu.bd', password: 'whatever123' });

    expect(wrongPasswordRes.status).toBe(401);
    expect(wrongPasswordRes.body.error.code).toBe('UNAUTHORIZED');
    expect(wrongPasswordRes.body.error.message).toBe('Invalid email or password');
  });
});
