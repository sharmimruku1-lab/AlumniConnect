import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, createAdminFixture, ensureUniversity, flushRedis, registerVerifiedUser, truncateAll } from './helpers.js';

const agent = buildAgent();
const mk = (name: string, dept: string, n: string) => ({ name, email: `${n}@diu.edu.bd`, department: dept, gradYear: '2020', password: 'password123' });

describe('department-admin user management', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('lists with search + state filters, only ever for the admin\'s own department', async () => {
    const cs = await registerVerifiedUser(agent, mk('Carol Coder', 'Computer Science', 'carol'));
    await registerVerifiedUser(agent, mk('Dave Coder', 'Computer Science', 'dave'), { approve: false });
    await registerVerifiedUser(agent, mk('Bea Biz', 'Business', 'bea'));
    const csAdmin = await createAdminFixture('DEPT_ADMIN', 'Computer Science', 'csa@diu.edu.bd');

    const all = await agent.get('/api/v1/admin/users').set(csAdmin.auth);
    expect(all.body.data.map((u: { department: string }) => u.department)).toEqual(['Computer Science', 'Computer Science']);
    expect((await agent.get('/api/v1/admin/users?q=carol').set(csAdmin.auth)).body.data.map((u: { id: string }) => u.id)).toEqual([cs.userId]);
    expect((await agent.get('/api/v1/admin/users?state=pending').set(csAdmin.auth)).body.data.map((u: { name: string }) => u.name)).toEqual(['Dave Coder']);
    // asking for another department changes nothing
    expect((await agent.get('/api/v1/admin/users?department=Business').set(csAdmin.auth)).body.data).toHaveLength(2);
  });

  it('a super admin cannot list, open, approve or suspend users at all', async () => {
    const u = await registerVerifiedUser(agent, mk('Pat', 'Design', 'pat'), { approve: false });
    const sa = await createAdminFixture('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    for (const res of [
      await agent.get('/api/v1/admin/users').set(sa.auth),
      await agent.get(`/api/v1/admin/users/${u.userId}`).set(sa.auth),
      await agent.post(`/api/v1/admin/users/${u.userId}/suspend`).set(sa.auth).send({ reason: 'whatever it is' }),
      await agent.get('/api/v1/admin/verification-queue').set(sa.auth),
      await agent.post(`/api/v1/admin/verification-queue/${u.userId}/approve`).set(sa.auth),
    ]) {
      expect(res.status).toBe(403);
    }
    expect((await prisma.user.findUniqueOrThrow({ where: { id: u.userId } })).reviewedAt).toBeNull();
  });

  it('shows detail with activity; non-admins, other departments and admin accounts are refused', async () => {
    const biz = await registerVerifiedUser(agent, mk('Bea Biz', 'Business', 'bea'));
    const other = await registerVerifiedUser(agent, mk('Carol Coder', 'Computer Science', 'carol'));
    const csAdmin = await createAdminFixture('DEPT_ADMIN', 'Computer Science', 'csa@diu.edu.bd');
    const bizAdmin = await createAdminFixture('DEPT_ADMIN', 'Business', 'bizadmin@diu.edu.bd');

    const detail = await agent.get(`/api/v1/admin/users/${biz.userId}`).set(bizAdmin.auth);
    expect(detail.status).toBe(200);
    expect(detail.body.data.activity).toMatchObject({ posts: 0, connections: 0 });

    expect((await agent.get(`/api/v1/admin/users/${biz.userId}`).set(csAdmin.auth)).status).toBe(403);
    expect((await agent.post(`/api/v1/admin/users/${biz.userId}/suspend`).set(csAdmin.auth).send({ reason: 'nope nope' })).status).toBe(403);
    expect((await agent.get('/api/v1/admin/users').set({ Authorization: `Bearer ${other.accessToken}` })).status).toBe(403);
    expect((await agent.get(`/api/v1/admin/users/${csAdmin.id}`).set(bizAdmin.auth)).status).toBe(403); // admins aren't ordinary users
  });

  it('suspend cuts access immediately (even with a live token), blocks login, is audited, and reactivate restores it', async () => {
    const u = await registerVerifiedUser(agent, mk('Eve Ex', 'Design', 'eve'));
    const admin = await createAdminFixture('DEPT_ADMIN', 'Design', 'designadmin@diu.edu.bd');
    const userAuth = { Authorization: `Bearer ${u.accessToken}` };
    expect((await agent.get('/api/v1/communities/mine').set(userAuth)).status).toBe(200);

    expect((await agent.post(`/api/v1/admin/users/${u.userId}/suspend`).set(admin.auth).send({ reason: '' })).status).toBe(400);
    expect((await agent.post(`/api/v1/admin/users/${u.userId}/suspend`).set(admin.auth).send({ reason: 'Spamming the feed' })).status).toBe(204);
    expect((await agent.post(`/api/v1/admin/users/${u.userId}/suspend`).set(admin.auth).send({ reason: 'again again' })).status).toBe(409);

    const blocked = await agent.get('/api/v1/communities/mine').set(userAuth);
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('ACCOUNT_SUSPENDED');
    expect((await agent.post('/api/v1/auth/login').send({ email: 'eve@diu.edu.bd', password: 'password123' })).status).toBe(401);
    expect((await agent.post('/api/v1/auth/refresh').set('Cookie', u.refreshCookie)).status).toBe(401);

    expect((await agent.post(`/api/v1/admin/users/${u.userId}/reactivate`).set(admin.auth).send({ note: 'Appeal accepted' })).status).toBe(204);
    expect((await agent.post('/api/v1/auth/login').send({ email: 'eve@diu.edu.bd', password: 'password123' })).status).toBe(200);

    const detail = await agent.get(`/api/v1/admin/users/${u.userId}`).set(admin.auth);
    expect(detail.body.data.history.map((h: { action: string; details: string | null }) => [h.action, h.details])).toEqual([
      ['USER_REACTIVATED', 'Appeal accepted'],
      ['USER_SUSPENDED', 'Spamming the feed'],
    ]);
  });

  it('approve is recorded in the audit trail too', async () => {
    const a = await registerVerifiedUser(agent, mk('Pat Pend', 'Design', 'pat'), { approve: false });
    const admin = await createAdminFixture('DEPT_ADMIN', 'Design', 'designadmin@diu.edu.bd');
    await agent.post(`/api/v1/admin/verification-queue/${a.userId}/approve`).set(admin.auth);
    const detail = await agent.get(`/api/v1/admin/users/${a.userId}`).set(admin.auth);
    expect(detail.body.data.history[0]).toMatchObject({ action: 'USER_APPROVED' });
    expect(detail.body.data.state).toBe('active');
  });
});
