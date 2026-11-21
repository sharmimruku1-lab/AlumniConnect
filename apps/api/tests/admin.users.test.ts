import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { signAccessToken } from '../src/platform/auth/jwt.js';
import { buildAgent, ensureUniversity, flushRedis, registerVerifiedUser, truncateAll } from './helpers.js';

const agent = buildAgent();
const mk = (name: string, dept: string, n: string) => ({ name, email: `${n}@diu.edu.bd`, department: dept, gradYear: '2020', password: 'password123' });

async function admin(role: 'SUPER_ADMIN' | 'DEPT_ADMIN', dept: string | null, email: string) {
  const uni = await ensureUniversity();
  const u = await prisma.user.create({
    data: {
      email, passwordHash: 'x', status: 'EMAIL_VERIFIED', role, managedDepartment: dept ?? undefined, universityId: uni.id, reviewedAt: new Date(),
      profile: { create: { universityId: uni.id, fullName: `Admin ${email}`, department: dept ?? 'Administration', graduationYear: 2015 } },
    },
  });
  return { id: u.id, auth: { Authorization: `Bearer ${signAccessToken({ sub: u.id, role: u.role, universityId: u.universityId })}` } };
}

describe('admin user management', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('lists with search + state filters; a department admin only ever sees their own department', async () => {
    const cs = await registerVerifiedUser(agent, mk('Carol Coder', 'Computer Science', 'carol'));
    await registerVerifiedUser(agent, mk('Dave Coder', 'Computer Science', 'dave'), { approve: false });
    await registerVerifiedUser(agent, mk('Bea Biz', 'Business', 'bea'));
    const sa = await admin('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    const csAdmin = await admin('DEPT_ADMIN', 'Computer Science', 'csa@diu.edu.bd');

    const all = await agent.get('/api/v1/admin/users').set(sa.auth);
    expect(all.body.data).toHaveLength(3);
    expect((await agent.get('/api/v1/admin/users?q=carol').set(sa.auth)).body.data.map((u: { name: string }) => u.name)).toEqual(['Carol Coder']);
    expect((await agent.get('/api/v1/admin/users?state=pending').set(sa.auth)).body.data.map((u: { name: string }) => u.name)).toEqual(['Dave Coder']);
    expect((await agent.get('/api/v1/admin/users?department=Business').set(sa.auth)).body.data).toHaveLength(1);

    const scoped = await agent.get('/api/v1/admin/users?department=Business').set(csAdmin.auth); // tries to peek at Business
    expect(scoped.body.data.map((u: { department: string }) => u.department).sort()).toEqual(['Computer Science', 'Computer Science']);
    // the dept admin is not in the list (admins aren't "users"), and Carol is
    expect(scoped.body.data.some((u: { id: string }) => u.id === cs.userId)).toBe(true);
  });

  it('shows detail with activity and history; non-admins and out-of-scope admins are refused', async () => {
    const biz = await registerVerifiedUser(agent, mk('Bea Biz', 'Business', 'bea'));
    const other = await registerVerifiedUser(agent, mk('Carol Coder', 'Computer Science', 'carol'));
    const csAdmin = await admin('DEPT_ADMIN', 'Computer Science', 'csa@diu.edu.bd');
    const sa = await admin('SUPER_ADMIN', null, 'sa@diu.edu.bd');

    const detail = await agent.get(`/api/v1/admin/users/${biz.userId}`).set(sa.auth);
    expect(detail.status).toBe(200);
    expect(detail.body.data.activity).toMatchObject({ posts: 0, connections: 0 });

    expect((await agent.get(`/api/v1/admin/users/${biz.userId}`).set(csAdmin.auth)).status).toBe(403);
    expect((await agent.post(`/api/v1/admin/users/${biz.userId}/suspend`).set(csAdmin.auth).send({ reason: 'nope nope' })).status).toBe(403);
    expect((await agent.get('/api/v1/admin/users').set({ Authorization: `Bearer ${other.accessToken}` })).status).toBe(403);
    // admins are not manageable as ordinary users
    expect((await agent.get(`/api/v1/admin/users/${csAdmin.id}`).set(sa.auth)).status).toBe(403);
  });

  it('suspend cuts access immediately (even with a live token), blocks login, is audited, and reactivate restores it', async () => {
    const u = await registerVerifiedUser(agent, mk('Eve Ex', 'Design', 'eve'));
    const sa = await admin('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    const userAuth = { Authorization: `Bearer ${u.accessToken}` };
    expect((await agent.get('/api/v1/communities/mine').set(userAuth)).status).toBe(200);

    expect((await agent.post(`/api/v1/admin/users/${u.userId}/suspend`).set(sa.auth).send({ reason: '' })).status).toBe(400); // reason required
    expect((await agent.post(`/api/v1/admin/users/${u.userId}/suspend`).set(sa.auth).send({ reason: 'Spamming the feed' })).status).toBe(204);
    expect((await agent.post(`/api/v1/admin/users/${u.userId}/suspend`).set(sa.auth).send({ reason: 'again again' })).status).toBe(409);

    const blocked = await agent.get('/api/v1/communities/mine').set(userAuth);
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('ACCOUNT_SUSPENDED');
    expect((await agent.post('/api/v1/auth/login').send({ email: 'eve@diu.edu.bd', password: 'password123' })).status).toBe(401);
    expect((await agent.post('/api/v1/auth/refresh').set('Cookie', u.refreshCookie)).status).toBe(401); // sessions revoked

    expect((await agent.post(`/api/v1/admin/users/${u.userId}/reactivate`).set(sa.auth).send({ note: 'Appeal accepted' })).status).toBe(204);
    expect((await agent.post('/api/v1/auth/login').send({ email: 'eve@diu.edu.bd', password: 'password123' })).status).toBe(200);

    const detail = await agent.get(`/api/v1/admin/users/${u.userId}`).set(sa.auth);
    expect(detail.body.data.history.map((h: { action: string; details: string | null }) => [h.action, h.details])).toEqual([
      ['USER_REACTIVATED', 'Appeal accepted'],
      ['USER_SUSPENDED', 'Spamming the feed'],
    ]);
  });

  it('approve/reject are recorded in the audit trail too', async () => {
    const a = await registerVerifiedUser(agent, mk('Pat Pend', 'Design', 'pat'), { approve: false });
    const sa = await admin('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    await agent.post(`/api/v1/admin/verification-queue/${a.userId}/approve`).set(sa.auth);
    const detail = await agent.get(`/api/v1/admin/users/${a.userId}`).set(sa.auth);
    expect(detail.body.data.history[0]).toMatchObject({ action: 'USER_APPROVED' });
    expect(detail.body.data.state).toBe('active');
  });
});
