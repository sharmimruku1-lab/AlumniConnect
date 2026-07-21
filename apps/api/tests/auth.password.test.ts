import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as mailer from '../src/platform/mailer/consoleMailer.js';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, ensureUniversity, flushRedis, registerVerifiedUser, truncateAll } from './helpers.js';

const agent = buildAgent();

const payload = {
  name: 'Password User',
  email: 'password.user@diu.edu.bd',
  department: 'Mechanical Eng.',
  gradYear: '2019',
  password: 'password123',
};

describe('password reset and change', () => {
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

  it('forgot-password issues a reset token via the dev mailer, and reset-password changes it', async () => {
    await registerVerifiedUser(agent, payload);

    const spy = vi.spyOn(mailer, 'sendPasswordResetEmail');
    const forgotRes = await agent.post('/api/v1/auth/forgot-password').send({ email: payload.email });
    expect(forgotRes.status).toBe(204);
    expect(spy).toHaveBeenCalledTimes(1);
    const [, resetToken] = spy.mock.calls[0]!;

    const resetRes = await agent
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, newPassword: 'newpassword456' });
    expect(resetRes.status).toBe(204);

    const oldLogin = await agent
      .post('/api/v1/auth/login')
      .send({ email: payload.email, password: payload.password });
    expect(oldLogin.status).toBe(401);

    const newLogin = await agent
      .post('/api/v1/auth/login')
      .send({ email: payload.email, password: 'newpassword456' });
    expect(newLogin.status).toBe(200);
  });

  it('rejects reusing an already-used reset token', async () => {
    await registerVerifiedUser(agent, payload);
    const spy = vi.spyOn(mailer, 'sendPasswordResetEmail');
    await agent.post('/api/v1/auth/forgot-password').send({ email: payload.email });
    const [, resetToken] = spy.mock.calls[0]!;

    await agent.post('/api/v1/auth/reset-password').send({ token: resetToken, newPassword: 'first-new-pass' });
    const secondAttempt = await agent
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, newPassword: 'second-new-pass' });
    expect(secondAttempt.status).toBe(401);
  });

  it('does not reveal whether an email exists on forgot-password', async () => {
    const res = await agent.post('/api/v1/auth/forgot-password').send({ email: 'nobody@diu.edu.bd' });
    expect(res.status).toBe(204);
  });

  it('change-password requires the correct current password', async () => {
    const { accessToken } = await registerVerifiedUser(agent, payload);

    const wrongCurrent = await agent
      .patch('/api/v1/auth/password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: 'wrong', newPassword: 'newpassword456' });
    expect(wrongCurrent.status).toBe(401);

    const correct = await agent
      .patch('/api/v1/auth/password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: payload.password, newPassword: 'newpassword456' });
    expect(correct.status).toBe(204);

    const loginWithNew = await agent
      .post('/api/v1/auth/login')
      .send({ email: payload.email, password: 'newpassword456' });
    expect(loginWithNew.status).toBe(200);
  });
});
