/**
 * Consolidated pass over the six non-negotiable security tests from
 * AlumniConnect_Architecture_v1.0.md §17. This pass implements only Auth +
 * Profile (see AlumniConnect_Architecture_v1.0.md and docs/API.md for scope),
 * so three of the six have no corresponding module yet — they're marked N/A
 * here explicitly, in the test suite itself, rather than silently absent.
 * Delete each N/A marker and replace it with a real test when that module
 * is built.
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

  it.skip('N/A this pass: a Department Admin cannot act on another department\'s resources — no Admin module exists yet', () => {});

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

  it.skip('N/A this pass: a private batch community is invisible to non-members — no Community module exists yet', () => {});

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
