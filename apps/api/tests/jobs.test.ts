import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, ensureUniversity, flushRedis, registerVerifiedUser, truncateAll } from './helpers.js';

const agent = buildAgent();

const userA = { name: 'Job A', email: 'job.a@diu.edu.bd', department: 'Computer Science', gradYear: '2020', password: 'password123' };
const userB = { name: 'Job B', email: 'job.b@diu.edu.bd', department: 'Business', gradYear: '2021', password: 'password123' };

const jobPayload = {
  title: 'Software Engineer',
  company: 'Acme Corp',
  location: 'Dhaka',
  type: 'FULL_TIME',
  description: 'Build things.',
  applyUrl: 'https://acme.example/apply',
};

describe('jobs & referrals', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('POST /jobs creates a job post; GET /jobs lists it newest first', async () => {
    const a = await registerVerifiedUser(agent, userA);

    const create = await agent.post('/api/v1/jobs').set('Authorization', `Bearer ${a.accessToken}`).send(jobPayload);
    expect(create.status).toBe(201);
    expect(create.body.data.postedBy.id).toBe(a.userId);

    const list = await agent.get('/api/v1/jobs').set('Authorization', `Bearer ${a.accessToken}`);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].title).toBe('Software Engineer');
  });

  it('GET /jobs/:id returns a single job; 404 for an unknown id', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const create = await agent.post('/api/v1/jobs').set('Authorization', `Bearer ${a.accessToken}`).send(jobPayload);

    const get = await agent.get(`/api/v1/jobs/${create.body.data.id}`).set('Authorization', `Bearer ${a.accessToken}`);
    expect(get.status).toBe(200);
    expect(get.body.data.company).toBe('Acme Corp');

    const missing = await agent
      .get('/api/v1/jobs/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${a.accessToken}`);
    expect(missing.status).toBe(404);
  });

  it('only the poster can PATCH or DELETE their job post — 403 for anyone else', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);
    const create = await agent.post('/api/v1/jobs').set('Authorization', `Bearer ${a.accessToken}`).send(jobPayload);
    const jobId = create.body.data.id;

    const patchAttempt = await agent
      .patch(`/api/v1/jobs/${jobId}`)
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ title: 'Hacked' });
    expect(patchAttempt.status).toBe(403);

    const deleteAttempt = await agent.delete(`/api/v1/jobs/${jobId}`).set('Authorization', `Bearer ${b.accessToken}`);
    expect(deleteAttempt.status).toBe(403);

    const ownPatch = await agent
      .patch(`/api/v1/jobs/${jobId}`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ title: 'Senior Software Engineer' });
    expect(ownPatch.status).toBe(200);
    expect(ownPatch.body.data.title).toBe('Senior Software Engineer');

    const ownDelete = await agent.delete(`/api/v1/jobs/${jobId}`).set('Authorization', `Bearer ${a.accessToken}`);
    expect(ownDelete.status).toBe(204);
    const afterDelete = await agent.get(`/api/v1/jobs/${jobId}`).set('Authorization', `Bearer ${a.accessToken}`);
    expect(afterDelete.status).toBe(404);
  });

  it('a user can request a referral on someone else\'s job, but not their own, and not twice', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);
    const create = await agent.post('/api/v1/jobs').set('Authorization', `Bearer ${a.accessToken}`).send(jobPayload);
    const jobId = create.body.data.id;

    const selfRequest = await agent
      .post(`/api/v1/jobs/${jobId}/referral-request`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ message: 'Refer me!' });
    expect(selfRequest.status).toBe(400);

    const request = await agent
      .post(`/api/v1/jobs/${jobId}/referral-request`)
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ message: 'Would love a referral' });
    expect(request.status).toBe(201);
    expect(request.body.data.status).toBe('PENDING');

    const duplicate = await agent
      .post(`/api/v1/jobs/${jobId}/referral-request`)
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ message: 'Again?' });
    expect(duplicate.status).toBe(409);
  });

  it('only the poster can list referral requests for their job', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);
    const create = await agent.post('/api/v1/jobs').set('Authorization', `Bearer ${a.accessToken}`).send(jobPayload);
    const jobId = create.body.data.id;

    await agent
      .post(`/api/v1/jobs/${jobId}/referral-request`)
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ message: 'Would love a referral' });

    const forbidden = await agent
      .get(`/api/v1/jobs/${jobId}/referral-requests`)
      .set('Authorization', `Bearer ${b.accessToken}`);
    expect(forbidden.status).toBe(403);

    const list = await agent
      .get(`/api/v1/jobs/${jobId}/referral-requests`)
      .set('Authorization', `Bearer ${a.accessToken}`);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].requester.id).toBe(b.userId);
  });
});
