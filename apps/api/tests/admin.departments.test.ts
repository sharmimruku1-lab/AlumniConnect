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

  it('registration only accepts real departments, and /public/meta reflects the table', async () => {
    const bad = await agent.post('/api/v1/auth/register').send(mk('Nope', 'Underwater Basket Weaving', 'nope'));
    expect(bad.status).toBe(400);

    const sa = await admin('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    await agent.post('/api/v1/admin/departments').set(sa.auth).send({ name: 'Marine Biology' });
    const meta = await agent.get('/api/v1/public/meta');
    expect(meta.body.data.departments).toContain('Marine Biology');
    expect((await agent.post('/api/v1/auth/register').send(mk('Mara', 'Marine Biology', 'mara'))).status).toBe(201);
  });

  it('super admin lists with counts, creates (no case-insensitive duplicates); department admins are refused', async () => {
    const sa = await admin('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    const csa = await admin('DEPT_ADMIN', 'Computer Science', 'csa@diu.edu.bd');
    await registerVerifiedUser(agent, mk('A', 'Computer Science', 'a'));
    await registerVerifiedUser(agent, mk('B', 'Computer Science', 'b'), { approve: false });

    const list = await agent.get('/api/v1/admin/departments').set(sa.auth);
    const cs = list.body.data.find((d: { name: string }) => d.name === 'Computer Science');
    expect(cs).toMatchObject({ alumni: 2, pending: 1, admins: 1 });

    expect((await agent.post('/api/v1/admin/departments').set(sa.auth).send({ name: 'computer science' })).status).toBe(409);
    expect((await agent.get('/api/v1/admin/departments').set(csa.auth)).status).toBe(403);
    expect((await agent.post('/api/v1/admin/departments').set(csa.auth).send({ name: 'Law' })).status).toBe(403);
  });

  it('rename cascades to profiles, admin scope and the department community (posts stay)', async () => {
    const sa = await admin('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    const csa = await admin('DEPT_ADMIN', 'Business', 'bizadmin@diu.edu.bd');
    const biz = await registerVerifiedUser(agent, mk('Bea', 'Business', 'bea'));
    const comm = await agent.get('/api/v1/communities/mine').set({ Authorization: `Bearer ${biz.accessToken}` });
    const deptCommunityId = comm.body.data.department.id;
    await agent.post(`/api/v1/communities/${deptCommunityId}/posts`).set({ Authorization: `Bearer ${biz.accessToken}` }).send({ text: 'hello dept' });

    const dept = await prisma.department.findFirstOrThrow({ where: { name: 'Business' } });
    const rename = await agent.patch(`/api/v1/admin/departments/${dept.id}`).set(sa.auth).send({ name: 'Commerce' });
    expect(rename.status).toBe(200);

    expect((await prisma.alumniProfile.findUniqueOrThrow({ where: { userId: biz.userId } })).department).toBe('Commerce');
    expect((await prisma.user.findUniqueOrThrow({ where: { id: csa.id } })).managedDepartment).toBe('Commerce');
    // same community (same id, same post), now under the new name
    const after = await agent.get('/api/v1/communities/mine').set({ Authorization: `Bearer ${biz.accessToken}` });
    expect(after.body.data.department.id).toBe(deptCommunityId);
    const posts = await agent.get(`/api/v1/communities/${deptCommunityId}/posts`).set({ Authorization: `Bearer ${biz.accessToken}` });
    expect(posts.body.data).toHaveLength(1);
    // the renamed department admin still has scope over their people
    const queueUsers = await agent.get('/api/v1/admin/users').set(csa.auth);
    expect(queueUsers.body.data).toHaveLength(1);

    expect((await agent.patch(`/api/v1/admin/departments/${dept.id}`).set(sa.auth).send({ name: 'Design' })).status).toBe(409); // taken
  });

  it('delete works only when empty, and is audited with a global activity log', async () => {
    const sa = await admin('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    await registerVerifiedUser(agent, mk('A', 'Design', 'a'));
    const design = await prisma.department.findFirstOrThrow({ where: { name: 'Design' } });
    const full = await agent.delete(`/api/v1/admin/departments/${design.id}`).set(sa.auth);
    expect(full.status).toBe(409);
    expect(full.body.error.message).toMatch(/1 member/);

    const created = await agent.post('/api/v1/admin/departments').set(sa.auth).send({ name: 'Temp Dept' });
    expect((await agent.delete(`/api/v1/admin/departments/${created.body.data.id}`).set(sa.auth)).status).toBe(204);

    const log = await agent.get('/api/v1/admin/audit-log').set(sa.auth);
    expect(log.body.data.map((e: { action: string }) => e.action)).toEqual(['DEPARTMENT_DELETED', 'DEPARTMENT_CREATED']);
  });

  it('admins can only be assigned to existing departments, and users cannot change their own department', async () => {
    const sa = await admin('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    const bad = await agent.post('/api/v1/admin/admins').set(sa.auth).send({ name: 'X', email: 'x@diu.edu.bd', department: 'Nowhere' });
    expect(bad.status).toBe(400);

    const u = await registerVerifiedUser(agent, mk('Mover', 'Design', 'mover'));
    await agent.patch('/api/v1/me').set({ Authorization: `Bearer ${u.accessToken}` }).send({ department: 'Business', bio: 'hi' });
    const p = await prisma.alumniProfile.findUniqueOrThrow({ where: { userId: u.userId } });
    expect(p.department).toBe('Design');
    expect(p.bio).toBe('hi');
  });
});
