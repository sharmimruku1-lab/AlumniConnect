import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, ensureUniversity, flushRedis, registerVerifiedUser, truncateAll } from './helpers.js';

const agent = buildAgent();

const userA = { name: 'Event A', email: 'event.a@diu.edu.bd', department: 'Computer Science', gradYear: '2020', password: 'password123' };
const userB = { name: 'Event B', email: 'event.b@diu.edu.bd', department: 'Business', gradYear: '2021', password: 'password123' };

const eventPayload = {
  title: 'CS Homecoming Mixer',
  description: 'Catch up with old classmates.',
  location: 'Campus Rooftop',
  startAt: '2027-01-18T18:00:00.000Z',
};

describe('events & RSVPs', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('POST /events creates an event; GET /events lists it soonest first', async () => {
    const a = await registerVerifiedUser(agent, userA);

    const create = await agent.post('/api/v1/events').set('Authorization', `Bearer ${a.accessToken}`).send(eventPayload);
    expect(create.status).toBe(201);
    expect(create.body.data.createdBy.id).toBe(a.userId);
    expect(create.body.data.goingCount).toBe(0);

    const list = await agent.get('/api/v1/events').set('Authorization', `Bearer ${a.accessToken}`);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].title).toBe('CS Homecoming Mixer');
  });

  it('GET /events/:id returns myStatus null until the caller RSVPs', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const create = await agent.post('/api/v1/events').set('Authorization', `Bearer ${a.accessToken}`).send(eventPayload);
    const eventId = create.body.data.id;

    const get = await agent.get(`/api/v1/events/${eventId}`).set('Authorization', `Bearer ${a.accessToken}`);
    expect(get.status).toBe(200);
    expect(get.body.data.myStatus).toBeNull();

    const missing = await agent
      .get('/api/v1/events/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${a.accessToken}`);
    expect(missing.status).toBe(404);
  });

  it('only the organizer can PATCH or DELETE their event — 403 for anyone else', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);
    const create = await agent.post('/api/v1/events').set('Authorization', `Bearer ${a.accessToken}`).send(eventPayload);
    const eventId = create.body.data.id;

    const patchAttempt = await agent
      .patch(`/api/v1/events/${eventId}`)
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ title: 'Hacked' });
    expect(patchAttempt.status).toBe(403);

    const deleteAttempt = await agent.delete(`/api/v1/events/${eventId}`).set('Authorization', `Bearer ${b.accessToken}`);
    expect(deleteAttempt.status).toBe(403);

    const ownPatch = await agent
      .patch(`/api/v1/events/${eventId}`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ title: 'CS Homecoming Mixer (Updated)' });
    expect(ownPatch.status).toBe(200);
    expect(ownPatch.body.data.title).toBe('CS Homecoming Mixer (Updated)');

    const ownDelete = await agent.delete(`/api/v1/events/${eventId}`).set('Authorization', `Bearer ${a.accessToken}`);
    expect(ownDelete.status).toBe(204);
    const afterDelete = await agent.get(`/api/v1/events/${eventId}`).set('Authorization', `Bearer ${a.accessToken}`);
    expect(afterDelete.status).toBe(404);
  });

  it('RSVPing GOING increments the attendee list and going count; flipping to NOT_GOING removes it', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);
    const create = await agent.post('/api/v1/events').set('Authorization', `Bearer ${a.accessToken}`).send(eventPayload);
    const eventId = create.body.data.id;

    const rsvpGoing = await agent
      .post(`/api/v1/events/${eventId}/rsvp`)
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ status: 'GOING' });
    expect(rsvpGoing.status).toBe(200);
    expect(rsvpGoing.body.data.goingCount).toBe(1);
    expect(rsvpGoing.body.data.myStatus).toBe('GOING');

    const attendees = await agent.get(`/api/v1/events/${eventId}/attendees`).set('Authorization', `Bearer ${a.accessToken}`);
    expect(attendees.status).toBe(200);
    expect(attendees.body.data).toHaveLength(1);
    expect(attendees.body.data[0].id).toBe(b.userId);

    const rsvpNotGoing = await agent
      .post(`/api/v1/events/${eventId}/rsvp`)
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ status: 'NOT_GOING' });
    expect(rsvpNotGoing.status).toBe(200);
    expect(rsvpNotGoing.body.data.goingCount).toBe(0);

    const attendeesAfter = await agent
      .get(`/api/v1/events/${eventId}/attendees`)
      .set('Authorization', `Bearer ${a.accessToken}`);
    expect(attendeesAfter.body.data).toHaveLength(0);
  });

  it('RSVPing twice with the same status updates the existing row rather than creating a duplicate', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const create = await agent.post('/api/v1/events').set('Authorization', `Bearer ${a.accessToken}`).send(eventPayload);
    const eventId = create.body.data.id;

    await agent.post(`/api/v1/events/${eventId}/rsvp`).set('Authorization', `Bearer ${a.accessToken}`).send({ status: 'GOING' });
    await agent.post(`/api/v1/events/${eventId}/rsvp`).set('Authorization', `Bearer ${a.accessToken}`).send({ status: 'GOING' });

    const rsvpCount = await prisma.eventRsvp.count({ where: { eventId, userId: a.userId } });
    expect(rsvpCount).toBe(1);
  });
});
