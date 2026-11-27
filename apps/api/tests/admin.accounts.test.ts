import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { signAccessToken } from '../src/platform/auth/jwt.js';
import { createSuperAdmin } from '../src/modules/admin/admins.service.js';
import { buildAgent, createAdminFixture, ensureUniversity, flushRedis, registerVerifiedUser, truncateAll } from './helpers.js';

const agent = buildAgent();
const alum = { name: 'Gate Alum', email: 'gate.alum@diu.edu.bd', department: 'Business', gradYear: '2020', password: 'password123' };

async function superAdminToken() {
  const sa = await createSuperAdmin({ email: 'root@diu.edu.bd', name: 'Root', password: 'rootpassword1' });
  const u = await prisma.user.findUniqueOrThrow({ where: { id: sa.id } });
  return { id: u.id, token: signAccessToken({ sub: u.id, role: u.role, universityId: u.universityId }) };
}

describe('admin accounts + approval gate', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('createSuperAdmin bootstraps a working super admin and refuses duplicates', async () => {
    await superAdminToken();
    const login = await agent.post('/api/v1/auth/login').send({ email: 'root@diu.edu.bd', password: 'rootpassword1' });
    expect(login.status).toBe(200);
    expect(login.body.data.user.role).toBe('SUPER_ADMIN');
    expect(login.body.data.user.approved).toBe(true);
    await expect(createSuperAdmin({ email: 'root@diu.edu.bd', name: 'X', password: 'whatever123' })).rejects.toThrow();
  });

  it('super admin creates a department admin who must change the temp password, and is scoped to their department', async () => {
    const { token } = await superAdminToken();
    const create = await agent
      .post('/api/v1/admin/admins')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Biz Admin', email: 'biz.admin@diu.edu.bd', department: 'Business' });
    expect(create.status).toBe(201);
    const temp = create.body.data.temporaryPassword as string;
    expect(temp.length).toBeGreaterThanOrEqual(8);

    const login = await agent.post('/api/v1/auth/login').send({ email: 'biz.admin@diu.edu.bd', password: temp });
    expect(login.status).toBe(200);
    expect(login.body.data.user).toMatchObject({ role: 'DEPT_ADMIN', managedDepartment: 'Business', mustChangePassword: true });

    const same = await agent.patch('/api/v1/auth/password').set('Authorization', `Bearer ${login.body.data.accessToken}`).send({ currentPassword: temp, newPassword: temp });
    expect(same.status).toBe(400);
    const change = await agent.patch('/api/v1/auth/password').set('Authorization', `Bearer ${login.body.data.accessToken}`).send({ currentPassword: temp, newPassword: 'my-own-password-1' });
    expect(change.status).toBe(204);

    const relogin = await agent.post('/api/v1/auth/login').send({ email: 'biz.admin@diu.edu.bd', password: 'my-own-password-1' });
    expect(relogin.body.data.user.mustChangePassword).toBe(false);

    // scope: a Business admin sees a Business applicant but not a CS one
    await registerVerifiedUser(agent, alum, { approve: false });
    await registerVerifiedUser(agent, { ...alum, email: 'cs.applicant@diu.edu.bd', department: 'Computer Science' }, { approve: false });
    const queue = await agent.get('/api/v1/admin/verification-queue').set('Authorization', `Bearer ${relogin.body.data.accessToken}`);
    expect(queue.body.data.map((u: { department: string }) => u.department)).toEqual(['Business']);
  });

  it('a department admin cannot create, list, or manage admins', async () => {
    const { token } = await superAdminToken();
    await agent.post('/api/v1/admin/admins').set('Authorization', `Bearer ${token}`).send({ name: 'D', email: 'd@diu.edu.bd', department: 'Design' });
    const dep = await prisma.user.findUniqueOrThrow({ where: { email: 'd@diu.edu.bd' } });
    const depToken = signAccessToken({ sub: dep.id, role: dep.role, universityId: dep.universityId });

    expect((await agent.get('/api/v1/admin/admins').set('Authorization', `Bearer ${depToken}`)).status).toBe(403);
    expect((await agent.post('/api/v1/admin/admins').set('Authorization', `Bearer ${depToken}`).send({ name: 'E', email: 'e@diu.edu.bd', department: 'Design' })).status).toBe(403);
    expect((await agent.post(`/api/v1/admin/admins/${dep.id}/reset-password`).set('Authorization', `Bearer ${depToken}`)).status).toBe(403);
  });

  it('rejects admin emails outside the university domain and duplicates', async () => {
    const { token } = await superAdminToken();
    const bad = await agent.post('/api/v1/admin/admins').set('Authorization', `Bearer ${token}`).send({ name: 'X', email: 'x@gmail.com', department: 'Design' });
    expect(bad.status).toBe(400);
    const ok = await agent.post('/api/v1/admin/admins').set('Authorization', `Bearer ${token}`).send({ name: 'D', email: 'd@diu.edu.bd', department: 'Design' });
    expect(ok.status).toBe(201);
    const dup = await agent.post('/api/v1/admin/admins').set('Authorization', `Bearer ${token}`).send({ name: 'D', email: 'd@diu.edu.bd', department: 'Design' });
    expect(dup.status).toBe(409);
  });

  it('suspending an admin cuts access immediately — but only while another active admin remains in the department', async () => {
    const { token } = await superAdminToken();
    const first = await agent.post('/api/v1/admin/admins').set('Authorization', `Bearer ${token}`).send({ name: 'D1', email: 'd1@diu.edu.bd', department: 'Design' });
    const adminToken = (await agent.post('/api/v1/auth/login').send({ email: 'd1@diu.edu.bd', password: first.body.data.temporaryPassword })).body.data.accessToken;
    expect((await agent.get('/api/v1/admin/stats').set('Authorization', `Bearer ${adminToken}`)).status).toBe(200);

    // sole admin: refused
    const refused = await agent.patch(`/api/v1/admin/admins/${first.body.data.admin.id}`).set('Authorization', `Bearer ${token}`).send({ status: 'SUSPENDED' });
    expect(refused.status).toBe(409);
    expect(refused.body.error.message).toMatch(/needs at least one other active admin/);

    // add a second admin, then it works and the first is cut off at once
    await agent.post('/api/v1/admin/admins').set('Authorization', `Bearer ${token}`).send({ name: 'D2', email: 'd2@diu.edu.bd', department: 'Design' });
    const ok = await agent.patch(`/api/v1/admin/admins/${first.body.data.admin.id}`).set('Authorization', `Bearer ${token}`).send({ status: 'SUSPENDED' });
    expect(ok.status).toBe(200);
    expect((await agent.get('/api/v1/admin/stats').set('Authorization', `Bearer ${adminToken}`)).status).toBe(403);
    expect((await agent.post('/api/v1/auth/login').send({ email: 'd1@diu.edu.bd', password: first.body.data.temporaryPassword })).status).toBe(401);
  });

  it('moving an admin out of a department is refused when they are its last active admin', async () => {
    const { token } = await superAdminToken();
    const biz = await agent.post('/api/v1/admin/admins').set('Authorization', `Bearer ${token}`).send({ name: 'B', email: 'b@diu.edu.bd', department: 'Business' });
    const move = await agent.patch(`/api/v1/admin/admins/${biz.body.data.admin.id}`).set('Authorization', `Bearer ${token}`).send({ department: 'Design' });
    expect(move.status).toBe(409);
    await agent.post('/api/v1/admin/admins').set('Authorization', `Bearer ${token}`).send({ name: 'B2', email: 'b2@diu.edu.bd', department: 'Business' });
    expect((await agent.patch(`/api/v1/admin/admins/${biz.body.data.admin.id}`).set('Authorization', `Bearer ${token}`).send({ department: 'Design' })).status).toBe(200);
  });

  it('pending users are gated to /me until their department admin approves them', async () => {
    const { token } = await (async () => {
      const a = await createAdminFixture('DEPT_ADMIN', 'Business', 'bizadmin@diu.edu.bd');
      return { token: a.token };
    })();
    const u = await registerVerifiedUser(agent, alum, { approve: false });
    const auth = { Authorization: `Bearer ${u.accessToken}` };

    const me = await agent.get('/api/v1/me').set(auth);
    expect(me.status).toBe(200);
    expect(me.body.data.approved).toBe(false);

    const feed = await agent.get('/api/v1/communities/mine').set(auth);
    expect(feed.status).toBe(403);
    expect(feed.body.error.code).toBe('PENDING_APPROVAL');
    expect((await agent.get('/api/v1/jobs').set(auth)).status).toBe(403);

    // not visible in the directory while pending
    const other = await registerVerifiedUser(agent, { ...alum, email: 'other@diu.edu.bd' });
    const disc = await agent.get('/api/v1/discover').set('Authorization', `Bearer ${other.accessToken}`);
    expect(disc.body.data).toHaveLength(0);
    expect((await agent.get(`/api/v1/alumni/${u.userId}`).set('Authorization', `Bearer ${other.accessToken}`)).status).toBe(404);

    const approve = await agent.post(`/api/v1/admin/verification-queue/${u.userId}/approve`).set('Authorization', `Bearer ${token}`);
    expect(approve.status).toBe(204);

    expect((await agent.get('/api/v1/communities/mine').set(auth)).status).toBe(200);
    expect((await agent.get('/api/v1/me').set(auth)).body.data.approved).toBe(true);
    const disc2 = await agent.get('/api/v1/discover').set('Authorization', `Bearer ${other.accessToken}`);
    expect(disc2.body.data).toHaveLength(1);
  });
});
