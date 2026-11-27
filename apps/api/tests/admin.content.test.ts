import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, createAdminFixture, ensureUniversity, flushRedis, registerVerifiedUser, truncateAll } from './helpers.js';

const agent = buildAgent();
const mk = (name: string, dept: string, n: string, gradYear = '2020') => ({ name, email: `${n}@diu.edu.bd`, department: dept, gradYear, password: 'password123' });
const auth = (u: { accessToken: string }) => ({ Authorization: `Bearer ${u.accessToken}` });

async function communities(u: { accessToken: string }) {
  return (await agent.get('/api/v1/communities/mine').set(auth(u))).body.data as { department: { id: string }; batch: { id: string } };
}

describe('department admin: read-only view of the department\'s content', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  async function scenario() {
    const cs = await registerVerifiedUser(agent, mk('Cora CS', 'Computer Science', 'cora'));
    const cs2 = await registerVerifiedUser(agent, mk('Carl CS', 'Computer Science', 'carl'));
    const biz = await registerVerifiedUser(agent, mk('Bea Biz', 'Business', 'bea')); // same batch (2020), other department
    const csC = await communities(cs);
    const batch = csC.batch.id;

    await agent.post(`/api/v1/communities/${csC.department.id}/posts`).set(auth(cs)).send({ text: 'CS department post' });
    await agent.post(`/api/v1/communities/${batch}/posts`).set(auth(cs)).send({ text: 'CS student in the shared batch feed' });
    await agent.post(`/api/v1/communities/${batch}/posts`).set(auth(biz)).send({ text: 'Business student in the shared batch feed' });
    const bizPostComment = (await agent.get(`/api/v1/communities/${batch}/posts`).set(auth(cs))).body.data.find((p: { text: string }) => p.text.startsWith('Business'));
    await agent.post(`/api/v1/posts/${bizPostComment.id}/comments`).set(auth(cs2)).send({ text: 'Carl comments on a business post' });

    await agent.post('/api/v1/jobs').set(auth(cs)).send({ title: 'CS Intern', company: 'Acme', type: 'INTERNSHIP', description: 'Join us' });
    await agent.post('/api/v1/jobs').set(auth(biz)).send({ title: 'Biz Analyst', company: 'Globex', type: 'FULL_TIME', description: 'Join them' });
    await agent.post('/api/v1/events').set(auth(cs)).send({ title: 'CS Meetup', description: 'Pizza', startAt: new Date(Date.now() + 86_400_000).toISOString() });
    await agent.post('/api/v1/events').set(auth(biz)).send({ title: 'Biz Mixer', description: 'Networking', startAt: new Date(Date.now() + 86_400_000).toISOString() });

    const csConn = await agent.post('/api/v1/connections').set(auth(cs)).send({ addresseeId: cs2.userId });
    await agent.patch(`/api/v1/connections/${csConn.body.data.id}`).set(auth(cs2)).send({ status: 'ACCEPTED' });

    const csAdmin = await createAdminFixture('DEPT_ADMIN', 'Computer Science', 'csadmin@diu.edu.bd');
    return { cs, cs2, biz, csAdmin };
  }

  it('shows the posts, jobs and events of the admin\'s own students — including in shared batch feeds — and none of another department\'s', async () => {
    const { csAdmin } = await scenario();

    const posts = await agent.get('/api/v1/admin/content/posts').set(csAdmin.auth);
    expect(posts.status).toBe(200);
    expect(posts.body.data.map((p: { text: string }) => p.text).sort()).toEqual(['CS department post', 'CS student in the shared batch feed']);
    expect(posts.body.data.find((p: { text: string }) => p.text.startsWith('CS student')).community).toBe('Batch 2020');

    const jobs = await agent.get('/api/v1/admin/content/jobs').set(csAdmin.auth);
    expect(jobs.body.data.map((j: { title: string }) => j.title)).toEqual(['CS Intern']);
    const events = await agent.get('/api/v1/admin/content/events').set(csAdmin.auth);
    expect(events.body.data.map((e: { title: string }) => e.title)).toEqual(['CS Meetup']);
  });

  it('opens one student: their posts, comments, jobs, events and connections', async () => {
    const { cs2, csAdmin } = await scenario();
    const res = await agent.get(`/api/v1/admin/users/${cs2.userId}/activity`).set(csAdmin.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.comments.map((c: { text: string }) => c.text)).toEqual(['Carl comments on a business post']);
    expect(res.body.data.connections.map((c: { name: string }) => c.name)).toEqual(['Cora CS']);
    expect(res.body.data.posts).toEqual([]);
  });

  it('refuses a student of another department, a super admin, a member, and the anonymous', async () => {
    const { cs, biz, csAdmin } = await scenario();
    expect((await agent.get(`/api/v1/admin/users/${biz.userId}/activity`).set(csAdmin.auth)).status).toBe(403);

    const sa = await createAdminFixture('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    for (const path of ['/admin/content/posts', '/admin/content/jobs', '/admin/content/events', `/admin/users/${cs.userId}/activity`]) {
      expect((await agent.get(`/api/v1${path}`).set(sa.auth)).status, `super admin ${path}`).toBe(403);
      expect((await agent.get(`/api/v1${path}`).set(auth(cs))).status, `member ${path}`).toBe(403);
      expect((await agent.get(`/api/v1${path}`)).status, `anonymous ${path}`).toBe(401);
    }
  });

  it('is read-only: a department admin still cannot post, comment or message as a member', async () => {
    const { cs, csAdmin } = await scenario();
    const c = await communities(cs);
    expect((await agent.post(`/api/v1/communities/${c.department.id}/posts`).set(csAdmin.auth).send({ text: 'hi' })).status).toBe(403);
    expect((await agent.get('/api/v1/conversations').set(csAdmin.auth)).status).toBe(403);
  });

  it('pages with a cursor', async () => {
    const { csAdmin } = await scenario();
    const first = await agent.get('/api/v1/admin/content/posts?limit=1').set(csAdmin.auth);
    expect(first.body.data).toHaveLength(1);
    expect(first.body.pageInfo.hasMore).toBe(true);
    const second = await agent.get(`/api/v1/admin/content/posts?limit=1&cursor=${first.body.pageInfo.nextCursor}`).set(csAdmin.auth);
    expect(second.body.data).toHaveLength(1);
    expect(second.body.data[0].id).not.toBe(first.body.data[0].id);
  });
});
