import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, ensureUniversity, flushRedis, registerVerifiedUser, truncateAll } from './helpers.js';

const agent = buildAgent();

const userA = { name: 'Msg A', email: 'msg.a@diu.edu.bd', department: 'Computer Science', gradYear: '2020', password: 'password123' };
const userB = { name: 'Msg B', email: 'msg.b@diu.edu.bd', department: 'Business', gradYear: '2021', password: 'password123' };
const userC = { name: 'Msg C', email: 'msg.c@diu.edu.bd', department: 'Design', gradYear: '2022', password: 'password123' };

async function connect(a: { accessToken: string }, b: { userId: string; accessToken: string }) {
  const created = await agent
    .post('/api/v1/connections')
    .set('Authorization', `Bearer ${a.accessToken}`)
    .send({ addresseeId: b.userId });
  await agent
    .patch(`/api/v1/connections/${created.body.data.id}`)
    .set('Authorization', `Bearer ${b.accessToken}`)
    .send({ status: 'ACCEPTED' });
}

describe('messaging', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('cannot start a conversation with someone you are not connected to', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);

    const attempt = await agent
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ recipientId: b.userId });
    expect(attempt.status).toBe(403);
  });

  it('connected users can start a conversation, send messages, and see it in their conversation list', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);
    await connect(a, b);

    const start = await agent
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ recipientId: b.userId });
    expect(start.status).toBe(201);
    const conversationId = start.body.data.id;

    const send = await agent
      .post(`/api/v1/conversations/${conversationId}/messages`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ text: 'Hey there!' });
    expect(send.status).toBe(201);
    expect(send.body.data.sender.id).toBe(a.userId);

    const reply = await agent
      .post(`/api/v1/conversations/${conversationId}/messages`)
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ text: 'Hi! Good to hear from you.' });
    expect(reply.status).toBe(201);

    const messages = await agent
      .get(`/api/v1/conversations/${conversationId}/messages`)
      .set('Authorization', `Bearer ${a.accessToken}`);
    expect(messages.status).toBe(200);
    expect(messages.body.data).toHaveLength(2);

    const aList = await agent.get('/api/v1/conversations').set('Authorization', `Bearer ${a.accessToken}`);
    expect(aList.body.data).toHaveLength(1);
    expect(aList.body.data[0].participant.id).toBe(b.userId);
    expect(aList.body.data[0].lastMessage.text).toBe('Hi! Good to hear from you.');

    const bNotifications = await agent.get('/api/v1/notifications').set('Authorization', `Bearer ${b.accessToken}`);
    expect(bNotifications.body.data.some((n: { type: string }) => n.type === 'NEW_MESSAGE')).toBe(true);
  });

  it('starting a conversation twice returns the same conversation, not a duplicate', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);
    await connect(a, b);

    const first = await agent
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ recipientId: b.userId });
    const second = await agent
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ recipientId: a.userId });

    expect(second.body.data.id).toBe(first.body.data.id);
    const count = await prisma.conversation.count();
    expect(count).toBe(1);
  });

  it('a third party cannot read or send messages in a conversation they are not part of', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);
    const c = await registerVerifiedUser(agent, userC);
    await connect(a, b);

    const start = await agent
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ recipientId: b.userId });
    const conversationId = start.body.data.id;

    const readAttempt = await agent
      .get(`/api/v1/conversations/${conversationId}/messages`)
      .set('Authorization', `Bearer ${c.accessToken}`);
    expect(readAttempt.status).toBe(403);

    const sendAttempt = await agent
      .post(`/api/v1/conversations/${conversationId}/messages`)
      .set('Authorization', `Bearer ${c.accessToken}`)
      .send({ text: 'Sneaky' });
    expect(sendAttempt.status).toBe(403);
  });
});
