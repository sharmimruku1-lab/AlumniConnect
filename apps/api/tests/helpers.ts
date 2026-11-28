import request from 'supertest';
import { vi } from 'vitest';
import { createApp } from '../src/app.js';
import * as mailer from '../src/platform/mailer/index.js';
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
  mailer.clearOutbox();
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE "UserSkill", "Skill", "CareerEntry", "EmailVerification", "PasswordReset", "AlumniProfile", "User", "Community", "Department", "Batch" RESTART IDENTITY CASCADE`,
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

/** A batch of a department ("51st batch"), created if missing. */
export async function ensureBatch(department: string, number: number) {
  const university = await ensureUniversity();
  await ensureDepartment(department);
  return prisma.batch.upsert({
    where: { universityId_department_number: { universityId: university.id, department, number } },
    update: {},
    create: { universityId: university.id, department, number },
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

/** `batch` is a batch NUMBER of the department (e.g. 51); the helper creates it if needed. */
export type RegisterPayload = { name: string; email: string; department: string; gradYear: string; password: string; studentId?: string; batch?: number };

/**
 * Registers a user via the real endpoint and captures the verification code
 * via a spy on the console mailer stub (the code is hashed in the DB, so
 * there's no other way to recover it in a test).
 */
export async function registerAndCaptureCode(
  agent: ReturnType<typeof buildAgent>,
  payload: RegisterPayload,
): Promise<RegisteredUser> {
  await ensureDepartment(payload.department); // registration only accepts real departments
  const { batch, ...body } = payload;
  const batchId = batch ? (await ensureBatch(payload.department, batch)).id : undefined;
  const spy = vi.spyOn(mailer, 'sendVerificationCodeEmail');
  const res = await agent.post('/api/v1/auth/register').send({ ...body, batchId });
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
  payload: RegisterPayload,
  options: { approve?: boolean } = {},
) {
  const { email, code } = await registerAndCaptureCode(agent, payload);
  const res = await agent.post('/api/v1/auth/verify-email').send({ email, code });
  if (res.status !== 200) {
    throw new Error(`Verification failed in test helper: ${res.status} ${JSON.stringify(res.body)} ${res.text}`);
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

export type Mail = ReturnType<typeof mailer.getOutbox>[number];

/** Newest email sent to an address (optionally with a subject fragment), or undefined. */
export function latestMailTo(email: string, subjectIncludes?: string): Mail | undefined {
  return [...mailer.getOutbox()].reverse().find((m) => m.to === email && (!subjectIncludes || m.subject.includes(subjectIncludes)));
}

export function mailsTo(email: string): Mail[] {
  return mailer.getOutbox().filter((m) => m.to === email);
}

/** The ?token=... from the set-password / reset link in an email. */
export function tokenFromMail(mail: Mail): string {
  const m = mail.text.match(/token=([^&\s]+)/);
  if (!m) throw new Error(`No token link in email "${mail.subject}"`);
  return decodeURIComponent(m[1]!);
}

/**
 * Completes an admin invitation exactly like the real flow: open the emailed link and choose a password.
 * By default it then signs an access token directly (a real login would burn the per-IP login limit that
 * tests run with); pass { login: true } to also exercise POST /auth/login.
 */
export async function acceptAdminInvite(
  agent: ReturnType<typeof buildAgent>,
  email: string,
  password = 'Admin-pass-123',
  options: { login?: boolean } = {},
) {
  const mail = latestMailTo(email, 'password') ?? latestMailTo(email, 'department admin');
  if (!mail) throw new Error(`No invite email for ${email}`);
  const set = await agent.post('/api/v1/auth/reset-password').send({ token: tokenFromMail(mail), newPassword: password });
  if (set.status !== 204) throw new Error(`Setting password failed: ${JSON.stringify(set.body)}`);
  if (options.login) {
    const login = await agent.post('/api/v1/auth/login').send({ email, password });
    return { accessToken: login.body.data?.accessToken as string, login, password };
  }
  const u = await prisma.user.findUniqueOrThrow({ where: { email } });
  return { accessToken: signAccessToken({ sub: u.id, role: u.role, universityId: u.universityId }), login: undefined, password };
}
