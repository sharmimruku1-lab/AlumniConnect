import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, ensureUniversity, flushRedis, registerVerifiedUser, truncateAll } from './helpers.js';

const agent = buildAgent();
const mk = (name: string, dept: string, year: string, n: string) => ({
  name, email: `${n}@diu.edu.bd`, department: dept, gradYear: year, password: 'password123',
});

describe('search + public meta', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('GET /public/meta works without auth and lists departments incl. ones from real profiles', async () => {
    await registerVerifiedUser(agent, mk('Zed', 'Astrophysics', '2020', 'zed'));
    const res = await agent.get('/api/v1/public/meta');
    expect(res.status).toBe(200);
    expect(res.body.data.universityName).toBe('Daffodil International University');
    expect(res.body.data.departments).toContain('Astrophysics');
    expect(res.body.data.departments).toContain('Computer Science');
    expect(res.body.data.alumniCount).toBe(1);
  });

  it('searches by name, company and skill; filters by department; excludes self', async () => {
    const me = await registerVerifiedUser(agent, mk('Searcher', 'Business', '2019', 'me'));
    const a = await registerVerifiedUser(agent, mk('Alice Wonder', 'Computer Science', '2020', 'alice'));
    await registerVerifiedUser(agent, mk('Bob Builder', 'Design', '2021', 'bob'));
    await agent.patch('/api/v1/me').set('Authorization', `Bearer ${a.accessToken}`).send({ currentCompany: 'Google' });
    await agent.post('/api/v1/me/skills').set('Authorization', `Bearer ${a.accessToken}`).send({ name: 'Rustlang', category: 'Programming Languages' });
    const auth = { Authorization: `Bearer ${me.accessToken}` };

    const byName = await agent.get('/api/v1/search/alumni?q=wond').set(auth);
    expect(byName.body.data.map((p: { name: string }) => p.name)).toEqual(['Alice Wonder']);

    const byCompany = await agent.get('/api/v1/search/alumni?q=goo').set(auth);
    expect(byCompany.body.data).toHaveLength(1);

    const bySkill = await agent.get('/api/v1/search/alumni?q=rustl').set(auth);
    expect(bySkill.body.data.map((p: { name: string }) => p.name)).toEqual(['Alice Wonder']);

    const byDept = await agent.get('/api/v1/search/alumni?department=Design').set(auth);
    expect(byDept.body.data.map((p: { name: string }) => p.name)).toEqual(['Bob Builder']);

    const self = await agent.get('/api/v1/search/alumni?q=Searcher').set(auth);
    expect(self.body.data).toHaveLength(0);

    const noAuth = await agent.get('/api/v1/search/alumni?q=a');
    expect(noAuth.status).toBe(401);
  });
});
