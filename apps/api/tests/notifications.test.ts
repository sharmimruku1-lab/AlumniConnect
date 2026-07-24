import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, ensureUniversity, flushRedis, registerVerifiedUser, truncateAll } from './helpers.js';

const agent = buildAgent();

const userA = { name: 'Notif A', email: 'notif.a@diu.edu.bd', department: 'Computer Science', gradYear: '2020', password: 'password123' };
const userB = { name: 'Notif B', email: 'notif.b@diu.edu.bd', department: 'Business', gradYear: '2021', password: 'password123' };

describe('notifications', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('sending a connection request notifies the addressee, and accepting notifies the requester back', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);

    const created = await agent
      .post('/api/v1/connections')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ addresseeId: b.userId });

    const bList = await agent.get('/api/v1/notifications').set('Authorization', `Bearer ${b.accessToken}`);
    expect(bList.status).toBe(200);
    expect(bList.body.data).toHaveLength(1);
    expect(bList.body.data[0].type).toBe('CONNECTION_REQUEST');
    expect(bList.body.unreadCount).toBe(1);

    await agent
      .patch(`/api/v1/connections/${created.body.data.id}`)
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ status: 'ACCEPTED' });

    const aList = await agent.get('/api/v1/notifications').set('Authorization', `Bearer ${a.accessToken}`);
    expect(aList.body.data).toHaveLength(1);
    expect(aList.body.data[0].type).toBe('CONNECTION_ACCEPTED');
  });

  it('POST /notifications/read with ids marks only those read; {all:true} marks everything read', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);
    const c = await registerVerifiedUser(agent, { ...userA, name: 'Notif C', email: 'notif.c@diu.edu.bd' });

    await agent.post('/api/v1/connections').set('Authorization', `Bearer ${a.accessToken}`).send({ addresseeId: b.userId });
    await agent.post('/api/v1/connections').set('Authorization', `Bearer ${c.accessToken}`).send({ addresseeId: b.userId });

    const list = await agent.get('/api/v1/notifications').set('Authorization', `Bearer ${b.accessToken}`);
    expect(list.body.data).toHaveLength(2);
    const firstId = list.body.data[0].id;

    const markOne = await agent
      .post('/api/v1/notifications/read')
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ ids: [firstId] });
    expect(markOne.status).toBe(204);

    const afterOne = await agent.get('/api/v1/notifications').set('Authorization', `Bearer ${b.accessToken}`);
    const marked = afterOne.body.data.find((n: { id: string }) => n.id === firstId);
    expect(marked.readAt).not.toBeNull();

    const markAll = await agent
      .post('/api/v1/notifications/read')
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ all: true });
    expect(markAll.status).toBe(204);

    const afterAllRead = await agent.get('/api/v1/notifications').set('Authorization', `Bearer ${b.accessToken}`);
    expect(afterAllRead.body.unreadCount).toBe(0);
  });

  it('a new job referral request notifies the job poster', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);

    const job = await agent
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ title: 'Engineer', company: 'Acme', type: 'FULL_TIME', description: 'Build things.' });

    await agent
      .post(`/api/v1/jobs/${job.body.data.id}/referral-request`)
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ message: 'Please refer me' });

    const list = await agent.get('/api/v1/notifications').set('Authorization', `Bearer ${a.accessToken}`);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].type).toBe('REFERRAL_REQUEST');
  });
});
