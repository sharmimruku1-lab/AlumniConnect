import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { acceptAdminInvite, buildAgent, createAdminFixture, ensureUniversity, latestMailTo, flushRedis, registerVerifiedUser, truncateAll } from './helpers.js';

const agent = buildAgent();
const mk = (name: string, dept: string, n: string) => ({ name, email: `${n}@diu.edu.bd`, department: dept, gradYear: '2020', password: 'password123' });
const newDept = (name: string, adminEmail: string) => ({ name, admin: { name: `${name} Admin`, email: adminEmail } });

describe('department management', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('creating a department requires its first admin, created together; /public/meta and registration reflect it', async () => {
    const sa = await createAdminFixture('SUPER_ADMIN', null, 'sa@diu.edu.bd');

    // no admin supplied -> refused, and nothing is created
    const noAdmin = await agent.post('/api/v1/admin/departments').set(sa.auth).send({ name: 'Marine Biology' });
    expect(noAdmin.status).toBe(400);
    expect(await prisma.department.count({ where: { name: 'Marine Biology' } })).toBe(0);

    const created = await agent.post('/api/v1/admin/departments').set(sa.auth).send(newDept('Marine Biology', 'marine.admin@diu.edu.bd'));
    expect(created.status).toBe(201);
    expect(created.body.data.invited).toBe(true);
    expect(latestMailTo('marine.admin@diu.edu.bd', 'department admin')).toBeDefined();
    const adminRow = await prisma.user.findUniqueOrThrow({ where: { email: 'marine.admin@diu.edu.bd' } });
    expect(adminRow).toMatchObject({ role: 'DEPT_ADMIN', managedDepartment: 'Marine Biology', mustChangePassword: true });

    expect((await agent.get('/api/v1/public/meta')).body.data.departments).toContain('Marine Biology');
    expect((await agent.post('/api/v1/auth/register').send(mk('Mara', 'Marine Biology', 'mara'))).status).toBe(201);
    expect((await agent.post('/api/v1/auth/register').send(mk('Nope', 'Underwater Basket Weaving', 'nope'))).status).toBe(400);
  });

  it('a failed admin (bad email domain) leaves no half-created department behind', async () => {
    const sa = await createAdminFixture('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    const bad = await agent.post('/api/v1/admin/departments').set(sa.auth).send(newDept('Law', 'law.admin@gmail.com'));
    expect(bad.status).toBe(400);
    expect(await prisma.department.count({ where: { name: 'Law' } })).toBe(0);
  });

  it('lists counts and flags departments with no active admin; duplicates and department admins are refused', async () => {
    const sa = await createAdminFixture('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    const csa = await createAdminFixture('DEPT_ADMIN', 'Computer Science', 'csa@diu.edu.bd');
    await registerVerifiedUser(agent, mk('A', 'Computer Science', 'a'));
    await registerVerifiedUser(agent, mk('B', 'Computer Science', 'b'), { approve: false });

    const list = await agent.get('/api/v1/admin/departments').set(sa.auth);
    const cs = list.body.data.find((d: { name: string }) => d.name === 'Computer Science');
    expect(cs).toMatchObject({ alumni: 2, pending: 1, admins: 1, activeAdmins: 1, needsAdmin: false });
    const biz = list.body.data.find((d: { name: string }) => d.name === 'Business');
    expect(biz).toMatchObject({ admins: 0, needsAdmin: true }); // seeded departments with no admin are flagged

    expect((await agent.post('/api/v1/admin/departments').set(sa.auth).send(newDept('computer science', 'x@diu.edu.bd'))).status).toBe(409);
    expect((await agent.get('/api/v1/admin/departments').set(csa.auth)).status).toBe(403);
    expect((await agent.post('/api/v1/admin/departments').set(csa.auth).send(newDept('Law', 'law@diu.edu.bd'))).status).toBe(403);
  });

  it('rename cascades to profiles, admin scope and the department community (posts stay)', async () => {
    const sa = await createAdminFixture('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    const csa = await createAdminFixture('DEPT_ADMIN', 'Business', 'bizadmin@diu.edu.bd');
    const biz = await registerVerifiedUser(agent, mk('Bea', 'Business', 'bea'));
    const comm = await agent.get('/api/v1/communities/mine').set({ Authorization: `Bearer ${biz.accessToken}` });
    const deptCommunityId = comm.body.data.department.id;
    await agent.post(`/api/v1/communities/${deptCommunityId}/posts`).set({ Authorization: `Bearer ${biz.accessToken}` }).send({ text: 'hello dept' });

    const dept = await prisma.department.findFirstOrThrow({ where: { name: 'Business' } });
    expect((await agent.patch(`/api/v1/admin/departments/${dept.id}`).set(sa.auth).send({ name: 'Commerce' })).status).toBe(200);

    expect((await prisma.alumniProfile.findUniqueOrThrow({ where: { userId: biz.userId } })).department).toBe('Commerce');
    expect((await prisma.user.findUniqueOrThrow({ where: { id: csa.id } })).managedDepartment).toBe('Commerce');
    const after = await agent.get('/api/v1/communities/mine').set({ Authorization: `Bearer ${biz.accessToken}` });
    expect(after.body.data.department.id).toBe(deptCommunityId);
    expect((await agent.get(`/api/v1/communities/${deptCommunityId}/posts`).set({ Authorization: `Bearer ${biz.accessToken}` })).body.data).toHaveLength(1);
    expect((await agent.get('/api/v1/admin/users').set(csa.auth)).body.data).toHaveLength(1); // renamed department admin keeps scope
    expect((await agent.patch(`/api/v1/admin/departments/${dept.id}`).set(sa.auth).send({ name: 'Design' })).status).toBe(409);
  });

  it('a department with members cannot be deleted; an empty one can, and its admins are unassigned and suspended', async () => {
    const sa = await createAdminFixture('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    await registerVerifiedUser(agent, mk('A', 'Design', 'a'));
    const design = await prisma.department.findFirstOrThrow({ where: { name: 'Design' } });
    const full = await agent.delete(`/api/v1/admin/departments/${design.id}`).set(sa.auth);
    expect(full.status).toBe(409);
    expect(full.body.error.message).toMatch(/1 member/);

    const created = await agent.post('/api/v1/admin/departments').set(sa.auth).send(newDept('Temp Dept', 'temp.admin@diu.edu.bd'));
    const { accessToken: adminToken } = await acceptAdminInvite(agent, 'temp.admin@diu.edu.bd');
    expect((await agent.delete(`/api/v1/admin/departments/${created.body.data.department.id}`).set(sa.auth)).status).toBe(204);

    const row = await prisma.user.findUniqueOrThrow({ where: { email: 'temp.admin@diu.edu.bd' } });
    expect(row).toMatchObject({ status: 'SUSPENDED', managedDepartment: null });
    expect((await agent.get('/api/v1/admin/stats').set({ Authorization: `Bearer ${adminToken}` })).status).toBe(403);
    expect((await prisma.department.count({ where: { name: 'Temp Dept' } }))).toBe(0);
  });

  it('the activity log shows department/admin actions in full, but only the action and actor for user work', async () => {
    const sa = await createAdminFixture('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    const csa = await createAdminFixture('DEPT_ADMIN', 'Computer Science', 'csa@diu.edu.bd');
    const u = await registerVerifiedUser(agent, mk('Secret Student', 'Computer Science', 'secret'));
    await agent.post(`/api/v1/admin/users/${u.userId}/suspend`).set(csa.auth).send({ reason: 'very private reason' });
    await agent.post('/api/v1/admin/departments').set(sa.auth).send(newDept('Law', 'law.admin@diu.edu.bd'));

    const log = (await agent.get('/api/v1/admin/audit-log').set(sa.auth)).body.data as { action: string; target: string | null; details: string | null }[];
    const suspend = log.find((e) => e.action === 'USER_SUSPENDED')!;
    expect(suspend).toMatchObject({ target: null, details: null });
    expect(JSON.stringify(log)).not.toContain('Secret Student');
    expect(JSON.stringify(log)).not.toContain('very private reason');
    expect(log.find((e) => e.action === 'DEPARTMENT_CREATED')).toMatchObject({ details: 'Law' });
    expect(log.find((e) => e.action === 'ADMIN_CREATED')?.target).toBe('Law Admin');
  });

  it('admins can only be assigned to existing departments, and users cannot change their own department', async () => {
    const sa = await createAdminFixture('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    expect((await agent.post('/api/v1/admin/admins').set(sa.auth).send({ name: 'X', email: 'x@diu.edu.bd', department: 'Nowhere' })).status).toBe(400);

    const u = await registerVerifiedUser(agent, mk('Mover', 'Design', 'mover'));
    await agent.patch('/api/v1/me').set({ Authorization: `Bearer ${u.accessToken}` }).send({ department: 'Business', bio: 'hi' });
    const p = await prisma.alumniProfile.findUniqueOrThrow({ where: { userId: u.userId } });
    expect(p.department).toBe('Design');
    expect(p.bio).toBe('hi');
  });
});
