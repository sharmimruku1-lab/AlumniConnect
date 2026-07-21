import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, ensureUniversity, flushRedis, registerVerifiedUser, truncateAll } from './helpers.js';

const agent = buildAgent();

const userA = {
  name: 'Career A',
  email: 'career.a@diu.edu.bd',
  department: 'Computer Science',
  gradYear: '2020',
  password: 'password123',
};
const userB = {
  name: 'Career B',
  email: 'career.b@diu.edu.bd',
  department: 'Design',
  gradYear: '2022',
  password: 'password123',
};

describe('career entry endpoints', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('supports the full CRUD happy path', async () => {
    const { accessToken } = await registerVerifiedUser(agent, userA);
    const auth = { Authorization: `Bearer ${accessToken}` };

    const created = await agent
      .post('/api/v1/me/career')
      .set(auth)
      .send({ company: 'Acme', position: 'Engineer', startDate: '2022-01-01' });
    expect(created.status).toBe(201);
    const entryId = created.body.data.id;

    const listed = await agent.get('/api/v1/me/career').set(auth);
    expect(listed.status).toBe(200);
    expect(listed.body.data).toHaveLength(1);

    const updated = await agent
      .patch(`/api/v1/me/career/${entryId}`)
      .set(auth)
      .send({ position: 'Senior Engineer' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.position).toBe('Senior Engineer');

    const deleted = await agent.delete(`/api/v1/me/career/${entryId}`).set(auth);
    expect(deleted.status).toBe(204);

    const listedAfterDelete = await agent.get('/api/v1/me/career').set(auth);
    expect(listedAfterDelete.body.data).toHaveLength(0);
  });

  it("User B cannot PATCH or DELETE User A's career entry", async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);

    const created = await agent
      .post('/api/v1/me/career')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ company: 'Acme', position: 'Engineer', startDate: '2022-01-01' });
    const entryId = created.body.data.id;

    const patchAttempt = await agent
      .patch(`/api/v1/me/career/${entryId}`)
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ position: 'Hacked' });
    expect(patchAttempt.status).toBe(403);

    const deleteAttempt = await agent
      .delete(`/api/v1/me/career/${entryId}`)
      .set('Authorization', `Bearer ${b.accessToken}`);
    expect(deleteAttempt.status).toBe(403);

    const stillThere = await prisma.careerEntry.findUnique({ where: { id: entryId } });
    expect(stillThere?.position).toBe('Engineer');
  });

  it('404s for a career entry that does not exist', async () => {
    const { accessToken } = await registerVerifiedUser(agent, userA);
    const res = await agent
      .patch('/api/v1/me/career/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ position: 'X' });
    expect(res.status).toBe(404);
  });
});
