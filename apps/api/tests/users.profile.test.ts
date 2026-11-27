import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, ensureUniversity, flushRedis, registerVerifiedUser, truncateAll } from './helpers.js';

const agent = buildAgent();

const userA = {
  name: 'User A',
  email: 'user.a@diu.edu.bd',
  department: 'Computer Science',
  gradYear: '2020',
  password: 'password123',
};
const userB = {
  name: 'User B',
  email: 'user.b@diu.edu.bd',
  department: 'Business',
  gradYear: '2021',
  password: 'password123',
};

describe('profile endpoints', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('GET /me returns the caller\'s own profile', async () => {
    const { accessToken } = await registerVerifiedUser(agent, userA);
    const res = await agent.get('/api/v1/me').set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe(userA.email);
    expect(res.body.data.profile.department).toBe(userA.department);
  });

  it('GET /me requires authentication', async () => {
    const res = await agent.get('/api/v1/me');
    expect(res.status).toBe(401);
  });

  it('PATCH /me updates only the provided fields', async () => {
    const { accessToken } = await registerVerifiedUser(agent, userA);
    const res = await agent
      .patch('/api/v1/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ bio: 'Updated bio', city: 'Dhaka' });

    expect(res.status).toBe(200);
    expect(res.body.data.bio).toBe('Updated bio');
    expect(res.body.data.city).toBe('Dhaka');
    expect(res.body.data.department).toBe(userA.department); // untouched field survives
  });

  it("PATCH /me never lets one user's edit reach another user's row (no :id to spoof)", async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);

    await agent.patch('/api/v1/me').set('Authorization', `Bearer ${a.accessToken}`).send({ bio: 'A bio' });
    await agent.patch('/api/v1/me').set('Authorization', `Bearer ${b.accessToken}`).send({ bio: 'B bio' });

    const aProfile = await prisma.alumniProfile.findUnique({ where: { userId: a.userId } });
    const bProfile = await prisma.alumniProfile.findUnique({ where: { userId: b.userId } });
    expect(aProfile?.bio).toBe('A bio');
    expect(bProfile?.bio).toBe('B bio');
  });

  it('GET /alumni/:id returns only public fields for an EMAIL_VERIFIED user', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);

    const res = await agent.get(`/api/v1/alumni/${a.userId}`).set('Authorization', `Bearer ${b.accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.fullName).toBe(userA.name);
    expect(res.body.data).not.toHaveProperty('email');
    expect(res.body.data).not.toHaveProperty('phone');
    expect(res.body.data).not.toHaveProperty('studentId');
  });

  it('profiles carry connection and post counts (own and public)', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);
    const auth = (tok: string) => ({ Authorization: `Bearer ${tok}` });

    expect((await agent.get('/api/v1/me').set(auth(a.accessToken))).body.data.stats).toEqual({ connections: 0, posts: 0 });

    const req = await agent.post('/api/v1/connections').set(auth(a.accessToken)).send({ addresseeId: b.userId });
    await agent.patch(`/api/v1/connections/${req.body.data.id}`).set(auth(b.accessToken)).send({ status: 'ACCEPTED' });
    const communities = await agent.get('/api/v1/communities/mine').set(auth(a.accessToken));
    await agent.post(`/api/v1/communities/${communities.body.data.department.id}/posts`).set(auth(a.accessToken)).send({ text: 'hello' });

    expect((await agent.get('/api/v1/me').set(auth(a.accessToken))).body.data.stats).toEqual({ connections: 1, posts: 1 });
    expect((await agent.get(`/api/v1/alumni/${a.userId}`).set(auth(b.accessToken))).body.data.stats).toEqual({ connections: 1, posts: 1 });
  });

  it('GET /alumni/:id 404s for an unverified (REGISTERED) user', async () => {
    // Register but do not verify user A.
    const spy = await import('./helpers.js');
    const { code, email } = await spy.registerAndCaptureCode(agent, userA);
    void code;
    const unverified = await prisma.user.findUnique({ where: { email } });

    const b = await registerVerifiedUser(agent, userB);
    const res = await agent
      .get(`/api/v1/alumni/${unverified!.id}`)
      .set('Authorization', `Bearer ${b.accessToken}`);
    expect(res.status).toBe(404);
  });
});
