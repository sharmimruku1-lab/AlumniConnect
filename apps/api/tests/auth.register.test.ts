import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as mailer from '../src/platform/mailer/consoleMailer.js';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, ensureUniversity, flushRedis, truncateAll } from './helpers.js';

const agent = buildAgent();

const validPayload = {
  name: 'Test User',
  email: 'test.user@diu.edu.bd',
  department: 'Computer Science',
  gradYear: '2022',
  password: 'password123',
};

describe('POST /api/v1/auth/register', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('creates a user and profile, and never returns the password hash', async () => {
    const res = await agent.post('/api/v1/auth/register').send(validPayload);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ email: validPayload.email, status: 'REGISTERED' });
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');

    const user = await prisma.user.findUnique({ where: { email: validPayload.email } });
    expect(user).not.toBeNull();
    expect(user?.passwordHash).not.toBe(validPayload.password);
  });

  it('sends a 6-digit verification code via the dev mailer stub', async () => {
    const spy = vi.spyOn(mailer, 'sendVerificationCodeEmail');
    await agent.post('/api/v1/auth/register').send(validPayload);
    expect(spy).toHaveBeenCalledTimes(1);
    const [, code] = spy.mock.calls[0]!;
    expect(code).toMatch(/^\d{6}$/);
  });

  it('rejects a duplicate email', async () => {
    await agent.post('/api/v1/auth/register').send(validPayload);
    const res = await agent.post('/api/v1/auth/register').send(validPayload);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('rejects a password shorter than 8 characters', async () => {
    const res = await agent.post('/api/v1/auth/register').send({ ...validPayload, password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a missing required field', async () => {
    const { department, ...rest } = validPayload;
    const res = await agent.post('/api/v1/auth/register').send(rest);
    expect(res.status).toBe(400);
  });
});
