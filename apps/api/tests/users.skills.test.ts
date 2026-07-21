import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, ensureUniversity, flushRedis, registerVerifiedUser, truncateAll } from './helpers.js';

const agent = buildAgent();

const userA = {
  name: 'Skills A',
  email: 'skills.a@diu.edu.bd',
  department: 'Computer Science',
  gradYear: '2020',
  password: 'password123',
};
const userB = {
  name: 'Skills B',
  email: 'skills.b@diu.edu.bd',
  department: 'Business',
  gradYear: '2019',
  password: 'password123',
};

describe('skills endpoints', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('adds, updates, and removes a skill', async () => {
    const { accessToken } = await registerVerifiedUser(agent, userA);
    const auth = { Authorization: `Bearer ${accessToken}` };

    const added = await agent
      .post('/api/v1/me/skills')
      .set(auth)
      .send({ name: 'React', category: 'Frameworks', proficiency: 80 });
    expect(added.status).toBe(201);
    const userSkillId = added.body.data.id;

    const listed = await agent.get('/api/v1/me/skills').set(auth);
    expect(listed.body.data).toHaveLength(1);

    const updated = await agent
      .patch(`/api/v1/me/skills/${userSkillId}`)
      .set(auth)
      .send({ proficiency: 95 });
    expect(updated.status).toBe(200);
    expect(updated.body.data.proficiency).toBe(95);

    const removed = await agent.delete(`/api/v1/me/skills/${userSkillId}`).set(auth);
    expect(removed.status).toBe(204);

    const listedAfter = await agent.get('/api/v1/me/skills').set(auth);
    expect(listedAfter.body.data).toHaveLength(0);
  });

  it('two users adding the same skill name share one catalog row', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);

    await agent
      .post('/api/v1/me/skills')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ name: 'Python', category: 'Programming Languages', proficiency: 70 });
    await agent
      .post('/api/v1/me/skills')
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ name: 'Python', category: 'Programming Languages', proficiency: 40 });

    const skillRows = await prisma.skill.findMany({ where: { name: 'Python' } });
    expect(skillRows).toHaveLength(1);
  });

  it("User B cannot delete User A's skill", async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);

    const added = await agent
      .post('/api/v1/me/skills')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ name: 'Go', category: 'Programming Languages', proficiency: 60 });
    const userSkillId = added.body.data.id;

    const deleteAttempt = await agent
      .delete(`/api/v1/me/skills/${userSkillId}`)
      .set('Authorization', `Bearer ${b.accessToken}`);
    expect(deleteAttempt.status).toBe(403);

    const stillThere = await prisma.userSkill.findUnique({ where: { id: userSkillId } });
    expect(stillThere).not.toBeNull();
  });
});
