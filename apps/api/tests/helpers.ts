import request from 'supertest';
import { vi } from 'vitest';
import { createApp } from '../src/app.js';
import * as mailer from '../src/platform/mailer/consoleMailer.js';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { signAccessToken } from '../src/platform/auth/jwt.js';

export const TEST_UNIVERSITY = {
  name: 'Daffodil International University',
  emailDomain: 'diu.edu.bd',
};

export function buildAgent() {
  return request(createApp());
}

/** Truncates every domain table except University, which tests need to persist across runs. */
export async function truncateAll(): Promise<void> {
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE "UserSkill", "Skill", "CareerEntry", "EmailVerification", "PasswordReset", "AlumniProfile", "User", "Community", "Department" RESTART IDENTITY CASCADE`,
  );
}

export const BASE_DEPARTMENTS = ['Computer Science', 'Business', 'Design', 'Mechanical Eng.'];

export async function ensureDepartment(name: string) {
  const university = await ensureUniversity();
  return prisma.department.upsert({
    where: { universityId_name: { universityId: university.id, name } },
    update: {},
    create: { universityId: university.id, name },
  });
}

export async function ensureUniversity() {
  const university = await prisma.university.upsert({
    where: { emailDomain: TEST_UNIVERSITY.emailDomain },
    update: {},
    create: TEST_UNIVERSITY,
  });
  for (const name of BASE_DEPARTMENTS) {
    await prisma.department.upsert({
      where: { universityId_name: { universityId: university.id, name } },
      update: {},
      create: { universityId: university.id, name },
    });
  }
  return university;
}

export async function flushRedis(): Promise<void> {
  await redis.flushdb();
}

interface RegisteredUser {
  email: string;
  code: string;
}

/**
 * Registers a user via the real endpoint and captures the verification code
 * via a spy on the console mailer stub (the code is hashed in the DB, so
 * there's no other way to recover it in a test).
 */
export async function registerAndCaptureCode(
  agent: ReturnType<typeof buildAgent>,
  payload: { name: string; email: string; department: string; gradYear: string; password: string; studentId?: string },
): Promise<RegisteredUser> {
  await ensureDepartment(payload.department); // registration only accepts real departments
  const spy = vi.spyOn(mailer, 'sendVerificationCodeEmail');
  const res = await agent.post('/api/v1/auth/register').send(payload);
  if (res.status !== 201) {
    throw new Error(`Registration failed in test helper: ${JSON.stringify(res.body)}`);
  }
  const call = spy.mock.calls.find(([to]) => to === payload.email);
  if (!call) throw new Error('Verification code was not captured');
  return { email: payload.email, code: call[1] };
}

/** Registers, verifies, and returns the access token + refresh cookie for a fresh user. */
export async function registerVerifiedUser(
  agent: ReturnType<typeof buildAgent>,
  payload: { name: string; email: string; department: string; gradYear: string; password: string; studentId?: string },
  options: { approve?: boolean } = {},
) {
  const { email, code } = await registerAndCaptureCode(agent, payload);
  const res = await agent.post('/api/v1/auth/verify-email').send({ email, code });
  if (res.status !== 200) {
    throw new Error(`Verification failed in test helper: ${JSON.stringify(res.body)}`);
  }
  // Most tests are about features, not the verification gate, so users are
  // admin-approved by default. Pass { approve: false } to stay pending.
  if (options.approve !== false) {
    await prisma.user.update({ where: { id: res.body.data.user.id }, data: { reviewedAt: new Date() } });
  }
  const setCookie = res.headers['set-cookie'] as unknown as string[];
  const refreshCookie = setCookie.find((c) => c.startsWith('refreshToken='))!.split(';')[0]!;
  return {
    userId: res.body.data.user.id as string,
    accessToken: res.body.data.accessToken as string,
    refreshCookie,
  };
}

/** An already-active admin straight in the DB, with a signed token (skips /auth/login and its rate limiter). */
export async function createAdminFixture(role: 'SUPER_ADMIN' | 'DEPT_ADMIN', department: string | null, email: string) {
  const uni = await ensureUniversity();
  const u = await prisma.user.create({
    data: {
      email, passwordHash: 'x', status: 'EMAIL_VERIFIED', role, managedDepartment: department ?? undefined, universityId: uni.id, reviewedAt: new Date(),
      profile: { create: { universityId: uni.id, fullName: `Admin ${email}`, department: department ?? 'Administration', graduationYear: 2015 } },
    },
  });
  const token = signAccessToken({ sub: u.id, role: u.role, universityId: u.universityId });
  return { id: u.id, token, auth: { Authorization: `Bearer ${token}` } };
}
