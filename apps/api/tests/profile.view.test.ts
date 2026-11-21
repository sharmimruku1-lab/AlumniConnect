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
      email, passwordHash: 'x', status: 'EMAIL_VERIFIED', role, managedDepartment: dept ?? undefined, universityId: uni.id,
      profile: { create: { universityId: uni.id, fullName: `Admin ${email}`, department: dept ?? 'Administration', graduationYear: 2015 } },
    },
  });
  return { id: u.id, auth: { Authorization: `Bearer ${signAccessToken({ sub: u.id, role: u.role, universityId: u.universityId })}` } };
}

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

  it('a student cannot open a pending (unapproved) member, but can open an admin', async () => {
    const pending = await registerVerifiedUser(agent, mk('Pen Ding', 'Business', 'pen'), { approve: false });
    const s = await registerVerifiedUser(agent, mk('Stu Dent', 'Design', 'stu'));
    const sa = await admin('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    expect((await agent.get(`/api/v1/alumni/${pending.userId}`).set({ Authorization: `Bearer ${s.accessToken}` })).status).toBe(404);
    expect((await agent.get(`/api/v1/alumni/${sa.id}`).set({ Authorization: `Bearer ${s.accessToken}` })).status).toBe(200);
  });

  it('a super admin opens anyone, including pending users, and sees contact details and state', async () => {
    const pending = await registerVerifiedUser(agent, mk('Pen Ding', 'Business', 'pen'), { approve: false });
    const sa = await admin('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    const res = await agent.get(`/api/v1/alumni/${pending.userId}`).set(sa.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.adminView).toMatchObject({ email: 'pen@diu.edu.bd', state: 'pending' });
  });

  it('a department admin gets contact details only inside their department; elsewhere they see the normal public profile', async () => {
    const csAdmin = await admin('DEPT_ADMIN', 'Computer Science', 'csa@diu.edu.bd');
    const csPending = await registerVerifiedUser(agent, mk('Cs Pending', 'Computer Science', 'cspend'), { approve: false });
    const bizPending = await registerVerifiedUser(agent, mk('Biz Pending', 'Business', 'bizpend'), { approve: false });
    const bizActive = await registerVerifiedUser(agent, mk('Biz Active', 'Business', 'bizact'));

    const inDept = await agent.get(`/api/v1/alumni/${csPending.userId}`).set(csAdmin.auth);
    expect(inDept.status).toBe(200);
    expect(inDept.body.data.adminView.email).toBe('cspend@diu.edu.bd');

    expect((await agent.get(`/api/v1/alumni/${bizPending.userId}`).set(csAdmin.auth)).status).toBe(404); // out of scope + unpublished
    const publicOther = await agent.get(`/api/v1/alumni/${bizActive.userId}`).set(csAdmin.auth);
    expect(publicOther.status).toBe(200);
    expect(publicOther.body.data.adminView).toBeNull(); // no extra privilege outside their department
  });
});
