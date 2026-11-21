/**
 * Consolidated pass over the six non-negotiable security tests from
 * AlumniConnect_Architecture_v1.0.md §17. This now covers five of the
 * six — only file uploads have no corresponding module and stay marked N/A
 * here explicitly, in the test suite itself, rather than silently absent.
 */
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, ensureUniversity, flushRedis, registerVerifiedUser, truncateAll } from './helpers.js';

const agent = buildAgent();

const userA = {
  name: 'Security A',
  email: 'security.a@diu.edu.bd',
  department: 'Computer Science',
  gradYear: '2020',
  password: 'password123',
};
const userB = {
  name: 'Security B',
  email: 'security.b@diu.edu.bd',
  department: 'Business',
  gradYear: '2021',
  password: 'password123',
};

describe('non-negotiable security tests (architecture §17)', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('a Department Admin cannot act on another department\'s resources — full test in tests/admin.rbac.test.ts', async () => {
    const b = await registerVerifiedUser(agent, userB, { approve: false }); // Business
    const bcrypt = await import('bcryptjs');
    const university = await ensureUniversity();
    const passwordHash = await bcrypt.default.hash('password123', 4);
    await prisma.user.create({
      data: {
        email: 'sec.csadmin@diu.edu.bd',
        passwordHash,
        status: 'EMAIL_VERIFIED',
        role: 'DEPT_ADMIN',
        managedDepartment: 'Computer Science',
        universityId: university.id,
        profile: {
          create: { universityId: university.id, fullName: 'CS Admin', department: 'Computer Science', graduationYear: 2015 },
        },
      },
    });
    const adminLogin = await agent
      .post('/api/v1/auth/login')
      .send({ email: 'sec.csadmin@diu.edu.bd', password: 'password123' });

    const attempt = await agent
      .post(`/api/v1/admin/verification-queue/${b.userId}/approve`)
      .set('Authorization', `Bearer ${adminLogin.body.data.accessToken}`);
    expect(attempt.status).toBe(403);
  });

  it('an unverified (REGISTERED) user\'s profile is not visible in the alumni directory', async () => {
    const { registerAndCaptureCode } = await import('./helpers.js');
    const { email } = await registerAndCaptureCode(agent, userA);
    const unverified = await prisma.user.findUnique({ where: { email } });
    const b = await registerVerifiedUser(agent, userB);

    const res = await agent
      .get(`/api/v1/alumni/${unverified!.id}`)
      .set('Authorization', `Bearer ${b.accessToken}`);
    expect(res.status).toBe(404);
  });

  it('a user cannot edit another user\'s profile, and cannot edit another user\'s career entry', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const b = await registerVerifiedUser(agent, userB);

    // Profile: no :id to spoof, so verify by construction — B's edit only
    // ever touches B's own row, never A's.
    await agent
      .patch('/api/v1/me')
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ bio: 'B tried to change something' });
    const aProfile = await prisma.alumniProfile.findUnique({ where: { userId: a.userId } });
    expect(aProfile?.bio).toBeNull(); // untouched by B's request

    // Career entry: has a real :id, so the ownership check must actually run.
    const created = await agent
      .post('/api/v1/me/career')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ company: 'Acme', position: 'Engineer', startDate: '2022-01-01' });
    const attempt = await agent
      .patch(`/api/v1/me/career/${created.body.data.id}`)
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ position: 'Hacked' });
    expect(attempt.status).toBe(403);
  });

  it('a private (department) community is invisible to non-members — full test in tests/feed.posts.test.ts', async () => {
    const a = await registerVerifiedUser(agent, userA); // Computer Science
    const b = await registerVerifiedUser(agent, userB); // Business

    const mine = await agent.get('/api/v1/communities/mine').set('Authorization', `Bearer ${a.accessToken}`);
    const communityId = mine.body.data.department.id;

    const outsiderRead = await agent
      .get(`/api/v1/communities/${communityId}/posts`)
      .set('Authorization', `Bearer ${b.accessToken}`);
    expect(outsiderRead.status).toBe(403);
  });

  it('a replayed refresh token is rejected and revokes the whole token family', async () => {
    const { refreshCookie } = await registerVerifiedUser(agent, userA);
    const firstRotation = await agent.post('/api/v1/auth/refresh').set('Cookie', refreshCookie);
    const rotatedCookie = (firstRotation.headers['set-cookie'] as unknown as string[]).find((c) =>
      c.startsWith('refreshToken='),
    )!;

    const replay = await agent.post('/api/v1/auth/refresh').set('Cookie', refreshCookie);
    expect(replay.status).toBe(401);

    const afterRevocation = await agent.post('/api/v1/auth/refresh').set('Cookie', rotatedCookie);
    expect(afterRevocation.status).toBe(401);
  });

  it.skip('N/A this pass: an upload with a spoofed MIME type is rejected — no upload module exists yet', () => {});
});
