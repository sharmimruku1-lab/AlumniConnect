import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, createAdminFixture, ensureDepartment, ensureUniversity, flushRedis, latestMailTo, truncateAll } from './helpers.js';

const agent = buildAgent();

/**
 * Admins form a pool: a super admin invites them (optionally without a
 * department) and then assigns existing admins to departments by picking
 * them — no email to retype.
 */
describe('assigning existing admins to departments', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('an admin can be invited without a department, then a new department is created by picking them', async () => {
    const sa = await createAdminFixture('SUPER_ADMIN', null, 'sa@diu.edu.bd');

    const invited = await agent.post('/api/v1/admin/admins').set(sa.auth).send({ name: 'Pool Admin', email: 'pool@diu.edu.bd', department: '' });
    expect(invited.status).toBe(201);
    expect(invited.body.data.admin.department).toBeNull();
    expect(latestMailTo('pool@diu.edu.bd')!.text).toContain('assign you a department');

    // until assigned, they have no department to work on
    const pool = await prisma.user.findUniqueOrThrow({ where: { email: 'pool@diu.edu.bd' } });
    expect(pool.managedDepartment).toBeNull();

    const created = await agent.post('/api/v1/admin/departments').set(sa.auth).send({ name: 'Marine Biology', adminId: pool.id });
    expect(created.status).toBe(201);
    expect(created.body.data.invited).toBe(false);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: pool.id } })).managedDepartment).toBe('Marine Biology');
    expect(latestMailTo('pool@diu.edu.bd', 'You now manage the Marine Biology department')).toBeDefined();

    const depts = await agent.get('/api/v1/admin/departments').set(sa.auth);
    expect(depts.body.data.find((d: { name: string }) => d.name === 'Marine Biology')).toMatchObject({ activeAdmins: 1, needsAdmin: false });
  });

  it('an unassigned admin is told so and cannot do department work', async () => {
    const unassigned = await createAdminFixture('DEPT_ADMIN', null, 'waiting@diu.edu.bd');
    const res = await agent.get('/api/v1/admin/verification-queue').set(unassigned.auth);
    expect(res.status).toBe(403);
    expect(res.body.error.message).toMatch(/not assigned/i);
  });

  it('moving an admin into a new department keeps the old one staffed: the only active admin cannot be taken', async () => {
    const sa = await createAdminFixture('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    await ensureDepartment('Design');
    const solo = await createAdminFixture('DEPT_ADMIN', 'Design', 'solo@diu.edu.bd');

    const refused = await agent.post('/api/v1/admin/departments').set(sa.auth).send({ name: 'Film', adminId: solo.id });
    expect(refused.status).toBe(409);
    expect(refused.body.error.message).toMatch(/only active admin of Design/);
    expect(await prisma.department.count({ where: { name: 'Film' } })).toBe(0); // nothing half-created

    await createAdminFixture('DEPT_ADMIN', 'Design', 'second@diu.edu.bd');
    const moved = await agent.post('/api/v1/admin/departments').set(sa.auth).send({ name: 'Film', adminId: solo.id });
    expect(moved.status).toBe(201);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: solo.id } })).managedDepartment).toBe('Film');
  });

  it('suspended admins, unknown ids and super admins cannot be picked; exactly one of adminId / admin is required', async () => {
    const sa = await createAdminFixture('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    const suspended = await createAdminFixture('DEPT_ADMIN', null, 'susp@diu.edu.bd');
    await prisma.user.update({ where: { id: suspended.id }, data: { status: 'SUSPENDED' } });

    const post = (body: object) => agent.post('/api/v1/admin/departments').set(sa.auth).send(body);
    expect((await post({ name: 'Film', adminId: suspended.id })).status).toBe(409);
    expect((await post({ name: 'Film', adminId: '00000000-0000-4000-8000-000000000000' })).status).toBe(404);
    expect((await post({ name: 'Film', adminId: sa.id })).status).toBe(404);
    expect((await post({ name: 'Film' })).status).toBe(400);
    expect((await post({ name: 'Film', adminId: suspended.id, admin: { name: 'X', email: 'x@diu.edu.bd' } })).status).toBe(400);
  });

  it('assigning an existing admin to an existing department (the "+ Admin" action) emails them', async () => {
    const sa = await createAdminFixture('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    await ensureDepartment('Business');
    const pool = await createAdminFixture('DEPT_ADMIN', null, 'pool@diu.edu.bd');

    const res = await agent.patch(`/api/v1/admin/admins/${pool.id}`).set(sa.auth).send({ department: 'Business' });
    expect(res.status).toBe(200);
    expect(res.body.data.department).toBe('Business');
    expect(latestMailTo('pool@diu.edu.bd', 'You now manage the Business department')).toBeDefined();
  });

  it('department admins cannot assign admins', async () => {
    await ensureDepartment('Business');
    const da = await createAdminFixture('DEPT_ADMIN', 'Business', 'da@diu.edu.bd');
    const pool = await createAdminFixture('DEPT_ADMIN', null, 'pool@diu.edu.bd');
    expect((await agent.post('/api/v1/admin/departments').set(da.auth).send({ name: 'Film', adminId: pool.id })).status).toBe(403);
    expect((await agent.patch(`/api/v1/admin/admins/${pool.id}`).set(da.auth).send({ department: 'Business' })).status).toBe(403);
  });
});
