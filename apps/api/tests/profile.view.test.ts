import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, createAdminFixture, ensureUniversity, flushRedis, registerVerifiedUser, truncateAll } from './helpers.js';

const agent = buildAgent();
const mk = (name: string, dept: string, n: string) => ({ name, email: `${n}@diu.edu.bd`, department: dept, gradYear: '2020', password: 'password123' });

describe('viewing other people\'s profiles', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('a student sees another student\'s profile with career and skills, but no contact details', async () => {
    const a = await registerVerifiedUser(agent, mk('Ann Alum', 'Business', 'ann'));
    const b = await registerVerifiedUser(agent, mk('Ben Alum', 'Design', 'ben'));
    await agent.post('/api/v1/me/career').set({ Authorization: `Bearer ${a.accessToken}` }).send({ company: 'Acme', position: 'Analyst', startDate: '2022-01-01' });
    await agent.post('/api/v1/me/skills').set({ Authorization: `Bearer ${a.accessToken}` }).send({ name: 'Excel', category: 'Soft Skills' });

    const res = await agent.get(`/api/v1/alumni/${a.userId}`).set({ Authorization: `Bearer ${b.accessToken}` });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ userId: a.userId, fullName: 'Ann Alum', adminView: null });
    expect(res.body.data.career.map((c: { company: string }) => c.company)).toEqual(['Acme']);
    expect(res.body.data.skills.map((s: { skill: { name: string } }) => s.skill.name)).toEqual(['Excel']);
    expect(JSON.stringify(res.body.data)).not.toContain('ann@diu.edu.bd');
  });

  it('a student cannot open a pending member, nor an admin account', async () => {
    const pending = await registerVerifiedUser(agent, mk('Pen Ding', 'Business', 'pen'), { approve: false });
    const s = await registerVerifiedUser(agent, mk('Stu Dent', 'Design', 'stu'));
    const csa = await createAdminFixture('DEPT_ADMIN', 'Design', 'designadmin@diu.edu.bd');
    expect((await agent.get(`/api/v1/alumni/${pending.userId}`).set({ Authorization: `Bearer ${s.accessToken}` })).status).toBe(404);
    expect((await agent.get(`/api/v1/alumni/${csa.id}`).set({ Authorization: `Bearer ${s.accessToken}` })).status).toBe(404);
  });

  it('a super admin cannot open any member profile', async () => {
    const m = await registerVerifiedUser(agent, mk('Mem Ber', 'Business', 'mem'));
    const pending = await registerVerifiedUser(agent, mk('Pen Ding', 'Business', 'pen'), { approve: false });
    const sa = await createAdminFixture('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    expect((await agent.get(`/api/v1/alumni/${m.userId}`).set(sa.auth)).status).toBe(403);
    expect((await agent.get(`/api/v1/alumni/${pending.userId}`).set(sa.auth)).status).toBe(403);
  });

  it('a department admin gets full details for their own department (pending included) and 404 for every other department', async () => {
    const csAdmin = await createAdminFixture('DEPT_ADMIN', 'Computer Science', 'csa@diu.edu.bd');
    const csPending = await registerVerifiedUser(agent, mk('Cs Pending', 'Computer Science', 'cspend'), { approve: false });
    const bizPending = await registerVerifiedUser(agent, mk('Biz Pending', 'Business', 'bizpend'), { approve: false });
    const bizActive = await registerVerifiedUser(agent, mk('Biz Active', 'Business', 'bizact'));

    const inDept = await agent.get(`/api/v1/alumni/${csPending.userId}`).set(csAdmin.auth);
    expect(inDept.status).toBe(200);
    expect(inDept.body.data.adminView).toMatchObject({ email: 'cspend@diu.edu.bd', state: 'pending' });

    expect((await agent.get(`/api/v1/alumni/${bizPending.userId}`).set(csAdmin.auth)).status).toBe(404);
    expect((await agent.get(`/api/v1/alumni/${bizActive.userId}`).set(csAdmin.auth)).status).toBe(404); // not their department
  });
});
