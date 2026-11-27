import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, createAdminFixture, ensureUniversity, flushRedis, truncateAll } from './helpers.js';

const agent = buildAgent();

describe('admin accounts are admin-only', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('both admin roles are refused every member feature, but may read their own session', async () => {
    const sa = await createAdminFixture('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    const da = await createAdminFixture('DEPT_ADMIN', 'Design', 'da@diu.edu.bd');
    const memberPaths = [
      '/api/v1/communities/mine', '/api/v1/jobs', '/api/v1/events', '/api/v1/discover',
      '/api/v1/conversations', '/api/v1/notifications', '/api/v1/search/alumni?q=a',
      '/api/v1/me/career', '/api/v1/me/skills', '/api/v1/me/connections',
    ];
    for (const admin of [sa, da]) {
      for (const path of memberPaths) {
        const res = await agent.get(path).set(admin.auth);
        expect(res.status, path).toBe(403);
        expect(res.body.error.code).toBe('ADMIN_ONLY');
      }
      expect((await agent.post('/api/v1/jobs').set(admin.auth).send({ title: 't', company: 'c', type: 'FULL_TIME', description: 'd' })).status).toBe(403);
      expect((await agent.patch('/api/v1/me').set(admin.auth).send({ bio: 'x' })).status).toBe(403);
      const me = await agent.get('/api/v1/me').set(admin.auth);
      expect(me.status).toBe(200);
      expect(me.body.data.role).toBe(admin === sa ? 'SUPER_ADMIN' : 'DEPT_ADMIN');
      expect((await agent.get('/api/v1/public/meta')).status).toBe(200);
    }
  });

  it('a department admin who is not assigned to a department gets no admin powers', async () => {
    const orphan = await createAdminFixture('DEPT_ADMIN', null, 'orphan@diu.edu.bd');
    for (const path of ['/api/v1/admin/stats', '/api/v1/admin/users', '/api/v1/admin/verification-queue']) {
      expect((await agent.get(path).set(orphan.auth)).status, path).toBe(403);
    }
  });

  it('the super admin keeps counts and the departments/admins tools', async () => {
    const sa = await createAdminFixture('SUPER_ADMIN', null, 'sa@diu.edu.bd');
    for (const path of ['/api/v1/admin/stats', '/api/v1/admin/departments', '/api/v1/admin/admins', '/api/v1/admin/audit-log']) {
      expect((await agent.get(path).set(sa.auth)).status, path).toBe(200);
    }
  });
});
