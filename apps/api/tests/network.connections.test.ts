import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, ensureUniversity, flushRedis, registerVerifiedUser, truncateAll } from './helpers.js';

const agent = buildAgent();

const userA = { name: 'Net A', email: 'net.a@diu.edu.bd', department: 'Computer Science', gradYear: '2020', password: 'password123' };
const userB = { name: 'Net B', email: 'net.b@diu.edu.bd', department: 'Business', gradYear: '2021', password: 'password123' };
const userC = { name: 'Net C', email: 'net.c@diu.edu.bd', department: 'Design', gradYear: '2022', password: 'password123' };

describe('network/connections', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('GET /discover lists other verified users with status "none" by default', async () => {
    const a = await registerVerifiedUser(agent, userA);
    await registerVerifiedUser(agent, userB);

    const res = await agent.get('/api/v1/discover').set('Authorization', `Bearer ${a.accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1); // only B, A excludes self
    expect(res.body.data[0].status).toBe('none');
  });

  it('GET /discover filters by department and graduation year', async () => {
    const a = await registerVerifiedUser(agent, userA);
    await registerVerifiedUser(agent, userB);
    await registerVerifiedUser(agent, userC);

    const business = await agent.get('/api/v1/discover?department=Business').set('Authorization', `Bearer ${a.accessToken}`);
    expect(business.status).toBe(200);
    expect(business.body.data.map((p: { name: string }) => p.name)).toEqual(['Net B']);

    const year = await agent.get('/api/v1/discover?gradYear=2022').set('Authorization', `Bearer ${a.accessToken}`);
    expect(year.body.data.map((p: { name: string }) => p.name)).toEqual(['Net C']);

    const both = await agent.get('/api/v1/discover?department=Design&gradYear=2020').set('Authorization', `Bearer ${a.accessToken}`);
    expect(both.body.data).toHaveLength(0);
  });

  it('sending a request shows "requested" for the sender and "incoming" for the recipient', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);

    await agent
      .post('/api/v1/connections')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ addresseeId: b.userId });

    const aView = await agent.get('/api/v1/discover').set('Authorization', `Bearer ${a.accessToken}`);
    expect(aView.body.data.find((p: { id: string }) => p.id === b.userId).status).toBe('requested');

    const bView = await agent.get('/api/v1/discover').set('Authorization', `Bearer ${b.accessToken}`);
    expect(bView.body.data.find((p: { id: string }) => p.id === a.userId).status).toBe('incoming');
  });

  it('rejects connecting to yourself', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const res = await agent
      .post('/api/v1/connections')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ addresseeId: a.userId });
    expect(res.status).toBe(400);
  });

  it('rejects a duplicate pending request', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);

    await agent.post('/api/v1/connections').set('Authorization', `Bearer ${a.accessToken}`).send({ addresseeId: b.userId });
    const dup = await agent
      .post('/api/v1/connections')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ addresseeId: b.userId });
    expect(dup.status).toBe(409);
  });

  it('rejects a duplicate request sent in the OPPOSITE direction (the pair index)', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);

    await agent.post('/api/v1/connections').set('Authorization', `Bearer ${a.accessToken}`).send({ addresseeId: b.userId });
    // B tries to also request A — same pair, opposite direction.
    const reverse = await agent
      .post('/api/v1/connections')
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ addresseeId: a.userId });
    expect(reverse.status).toBe(409);
  });

  it('accepting makes both users show "connected" and appear in each other\'s connections list', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);

    const created = await agent
      .post('/api/v1/connections')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ addresseeId: b.userId });
    const connectionId = created.body.data.id;

    const accept = await agent
      .patch(`/api/v1/connections/${connectionId}`)
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ status: 'ACCEPTED' });
    expect(accept.status).toBe(200);

    const aConnections = await agent.get('/api/v1/me/connections').set('Authorization', `Bearer ${a.accessToken}`);
    expect(aConnections.body.data.map((p: { id: string }) => p.id)).toContain(b.userId);

    const bConnections = await agent.get('/api/v1/me/connections').set('Authorization', `Bearer ${b.accessToken}`);
    expect(bConnections.body.data.map((p: { id: string }) => p.id)).toContain(a.userId);
  });

  it('ONLY the addressee can accept or reject a request — the requester cannot', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);

    const created = await agent
      .post('/api/v1/connections')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ addresseeId: b.userId });
    const connectionId = created.body.data.id;

    // A (the requester) tries to accept their own request.
    const selfAccept = await agent
      .patch(`/api/v1/connections/${connectionId}`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ status: 'ACCEPTED' });
    expect(selfAccept.status).toBe(403);

    // An unrelated third party also cannot.
    const c = await registerVerifiedUser(agent, userC);
    const thirdParty = await agent
      .patch(`/api/v1/connections/${connectionId}`)
      .set('Authorization', `Bearer ${c.accessToken}`)
      .send({ status: 'ACCEPTED' });
    expect(thirdParty.status).toBe(403);

    const stillPending = await prisma.connection.findUnique({ where: { id: connectionId } });
    expect(stillPending?.status).toBe('PENDING');
  });

  it('a rejected request can be re-sent', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);

    const created = await agent
      .post('/api/v1/connections')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ addresseeId: b.userId });

    await agent
      .patch(`/api/v1/connections/${created.body.data.id}`)
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ status: 'REJECTED' });

    const retry = await agent
      .post('/api/v1/connections')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ addresseeId: b.userId });
    expect(retry.status).toBe(201);
  });

  it('DELETE /connections/:id requires being a participant', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);
    const c = await registerVerifiedUser(agent, userC);

    const created = await agent
      .post('/api/v1/connections')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ addresseeId: b.userId });

    const denied = await agent
      .delete(`/api/v1/connections/${created.body.data.id}`)
      .set('Authorization', `Bearer ${c.accessToken}`);
    expect(denied.status).toBe(403);

    const allowed = await agent
      .delete(`/api/v1/connections/${created.body.data.id}`)
      .set('Authorization', `Bearer ${a.accessToken}`);
    expect(allowed.status).toBe(204);
  });

  it('GET /me/connection-requests only returns requests addressed to me, with a mutual count', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);
    await agent.post('/api/v1/connections').set('Authorization', `Bearer ${a.accessToken}`).send({ addresseeId: b.userId });

    const bRequests = await agent.get('/api/v1/me/connection-requests').set('Authorization', `Bearer ${b.accessToken}`);
    expect(bRequests.body.data).toHaveLength(1);
    expect(bRequests.body.data[0].id).toBe(a.userId);
    expect(bRequests.body.data[0].mutual).toBe(0);

    const aRequests = await agent.get('/api/v1/me/connection-requests').set('Authorization', `Bearer ${a.accessToken}`);
    expect(aRequests.body.data).toHaveLength(0); // A sent, didn't receive
  });

  it('discover pagination: hasMore and nextCursor behave correctly', async () => {
    const a = await registerVerifiedUser(agent, userA);
    // userA + 3 more registered below = 3 "other" candidates for A.
    await registerVerifiedUser(agent, userB);
    await registerVerifiedUser(agent, userC);
    await registerVerifiedUser(agent, { name: 'Net D', email: 'net.d@diu.edu.bd', department: 'Design', gradYear: '2019', password: 'password123' });

    const page1 = await agent
      .get('/api/v1/discover?limit=2')
      .set('Authorization', `Bearer ${a.accessToken}`);
    expect(page1.body.data).toHaveLength(2);
    expect(page1.body.pageInfo.hasMore).toBe(true);
    expect(page1.body.pageInfo.nextCursor).toBeTruthy();

    const page2 = await agent
      .get(`/api/v1/discover?limit=2&cursor=${page1.body.pageInfo.nextCursor}`)
      .set('Authorization', `Bearer ${a.accessToken}`);
    expect(page2.body.data).toHaveLength(1);
    expect(page2.body.pageInfo.hasMore).toBe(false);

    const page1Ids = page1.body.data.map((p: { id: string }) => p.id);
    const page2Ids = page2.body.data.map((p: { id: string }) => p.id);
    expect(page1Ids.some((id: string) => page2Ids.includes(id))).toBe(false); // no overlap
  });
});
