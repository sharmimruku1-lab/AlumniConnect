import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { signAccessToken } from '../src/platform/auth/jwt.js';
import { buildAgent, ensureUniversity, flushRedis, registerVerifiedUser, truncateAll } from './helpers.js';

const agent = buildAgent();

const alumnus = { name: 'Regular Alum', email: 'regular.alum@diu.edu.bd', department: 'Computer Science', gradYear: '2020', password: 'password123', batch: 51 };
const csAlumnus2 = { name: 'CS Alum Two', email: 'cs.alum2@diu.edu.bd', department: 'Computer Science', gradYear: '2021', password: 'password123' };
const bizAlumnus = { name: 'Biz Alum', email: 'biz.alum@diu.edu.bd', department: 'Business', gradYear: '2020', password: 'password123', batch: 51 };

// Builds an admin fixture and signs its access token directly, rather than
// going through POST /auth/login — these tests create several admin
// fixtures each, and routing all of them through the real login endpoint
// would exhaust its per-IP rate limiter (5/15min, shared across every test
// in this file since `agent` wraps one long-lived app instance). Login
// itself is already covered by tests/auth.login.test.ts.
async function createAdmin(role: 'SUPER_ADMIN' | 'DEPT_ADMIN', managedDepartment: string | null, email: string) {
  const university = await ensureUniversity();
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: 'unused-in-this-test',
      status: 'EMAIL_VERIFIED',
      role,
      managedDepartment: managedDepartment ?? undefined,
      universityId: university.id,
      profile: {
        create: { universityId: university.id, fullName: `Admin ${email}`, department: managedDepartment ?? 'Administration', graduationYear: 2015 },
      },
    },
  });
  const accessToken = signAccessToken({ sub: user.id, role: user.role, universityId: user.universityId });
  return { userId: user.id, accessToken };
}

describe('admin RBAC', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('a non-admin (ALUMNI) gets 403 on every /admin route', async () => {
    const a = await registerVerifiedUser(agent, alumnus);
    const endpoints = [
      () => agent.get('/api/v1/admin/stats').set('Authorization', `Bearer ${a.accessToken}`),
      () => agent.get('/api/v1/admin/verification-queue').set('Authorization', `Bearer ${a.accessToken}`),
      () => agent.get('/api/v1/admin/moderation-queue').set('Authorization', `Bearer ${a.accessToken}`),
    ];
    for (const call of endpoints) {
      const res = await call();
      expect(res.status).toBe(403);
    }
  });

  it('a DEPT_ADMIN sees only their own department\'s pending users; a SUPER_ADMIN is refused (user work is for department admins)', async () => {
    await registerVerifiedUser(agent, alumnus, { approve: false }); // CS
    await registerVerifiedUser(agent, csAlumnus2, { approve: false }); // CS
    await registerVerifiedUser(agent, bizAlumnus, { approve: false }); // Business

    const superAdmin = await createAdmin('SUPER_ADMIN', null, 'super1@diu.edu.bd');
    const csAdmin = await createAdmin('DEPT_ADMIN', 'Computer Science', 'csadmin1@diu.edu.bd');

    const superView = await agent.get('/api/v1/admin/verification-queue').set('Authorization', `Bearer ${superAdmin.accessToken}`);
    expect(superView.status).toBe(403);

    const csView = await agent.get('/api/v1/admin/verification-queue').set('Authorization', `Bearer ${csAdmin.accessToken}`);
    expect(csView.body.data).toHaveLength(2);
    expect(csView.body.data.every((u: { department: string }) => u.department === 'Computer Science')).toBe(true);
  });

  it('a DEPT_ADMIN CANNOT approve or reject a user OUTSIDE their department — non-negotiable test', async () => {
    const biz = await registerVerifiedUser(agent, bizAlumnus, { approve: false });
    const csAdmin = await createAdmin('DEPT_ADMIN', 'Computer Science', 'csadmin2@diu.edu.bd');

    const approveAttempt = await agent
      .post(`/api/v1/admin/verification-queue/${biz.userId}/approve`)
      .set('Authorization', `Bearer ${csAdmin.accessToken}`);
    expect(approveAttempt.status).toBe(403);

    const rejectAttempt = await agent
      .post(`/api/v1/admin/verification-queue/${biz.userId}/reject`)
      .set('Authorization', `Bearer ${csAdmin.accessToken}`);
    expect(rejectAttempt.status).toBe(403);

    const stillUnreviewed = await prisma.user.findUnique({ where: { id: biz.userId } });
    expect(stillUnreviewed?.reviewedAt).toBeNull();
    expect(stillUnreviewed?.status).toBe('EMAIL_VERIFIED');
  });

  it('a DEPT_ADMIN CAN approve/reject within their own department, and reject actually suspends (blocks login)', async () => {
    const cs = await registerVerifiedUser(agent, alumnus, { approve: false });
    const csAdmin = await createAdmin('DEPT_ADMIN', 'Computer Science', 'csadmin3@diu.edu.bd');

    const approve = await agent
      .post(`/api/v1/admin/verification-queue/${cs.userId}/approve`)
      .set('Authorization', `Bearer ${csAdmin.accessToken}`);
    expect(approve.status).toBe(204);
    const reviewed = await prisma.user.findUnique({ where: { id: cs.userId } });
    expect(reviewed?.reviewedAt).not.toBeNull();

    // now reject a second user, confirm it suspends and blocks login
    const cs2 = await registerVerifiedUser(agent, csAlumnus2, { approve: false });
    const reject = await agent
      .post(`/api/v1/admin/verification-queue/${cs2.userId}/reject`)
      .set('Authorization', `Bearer ${csAdmin.accessToken}`);
    expect(reject.status).toBe(204);

    const loginAttempt = await agent.post('/api/v1/auth/login').send({ email: csAlumnus2.email, password: csAlumnus2.password });
    expect(loginAttempt.status).toBe(401);
  });

  it('moderation: a DEPT_ADMIN sees and can act on reports in their department and its batch feeds, not in another department', async () => {
    const cs = await registerVerifiedUser(agent, alumnus);
    const biz = await registerVerifiedUser(agent, bizAlumnus);

    const csCommunities = await agent.get('/api/v1/communities/mine').set('Authorization', `Bearer ${cs.accessToken}`);
    const csDeptId = csCommunities.body.data.department.id;
    const csBatchId = csCommunities.body.data.batch.id;

    const bizCommunities = await agent.get('/api/v1/communities/mine').set('Authorization', `Bearer ${biz.accessToken}`);
    const bizDeptId = bizCommunities.body.data.department.id;

    const csPost = await agent
      .post(`/api/v1/communities/${csDeptId}/posts`)
      .set('Authorization', `Bearer ${cs.accessToken}`)
      .send({ text: 'reportable CS post' });
    const csBatchPost = await agent
      .post(`/api/v1/communities/${csBatchId}/posts`)
      .set('Authorization', `Bearer ${cs.accessToken}`)
      .send({ text: 'reportable CS batch post' });
    const bizPost = await agent
      .post(`/api/v1/communities/${bizDeptId}/posts`)
      .set('Authorization', `Bearer ${biz.accessToken}`)
      .send({ text: 'reportable biz post' });

    await agent.post(`/api/v1/posts/${csPost.body.data.id}/report`).set('Authorization', `Bearer ${cs.accessToken}`).send({ reason: 'spam' });
    await agent.post(`/api/v1/posts/${csBatchPost.body.data.id}/report`).set('Authorization', `Bearer ${cs.accessToken}`).send({ reason: 'spam' });
    await agent.post(`/api/v1/posts/${bizPost.body.data.id}/report`).set('Authorization', `Bearer ${biz.accessToken}`).send({ reason: 'spam' });

    const csAdmin = await createAdmin('DEPT_ADMIN', 'Computer Science', 'csadmin4@diu.edu.bd');
    const queue = await agent.get('/api/v1/admin/moderation-queue').set('Authorization', `Bearer ${csAdmin.accessToken}`);
    // The CS department-feed and CS batch-feed reports — not the Business report.
    expect(queue.body.data.map((r: { post: { id: string } }) => r.post.id).sort()).toEqual([csPost.body.data.id, csBatchPost.body.data.id].sort());
    expect(queue.body.data.map((r: { feed: string }) => r.feed).sort()).toEqual(['51st batch', 'Department feed']);

    // Confirm the dept admin cannot act on the Business report even by guessing its id.
    const bizReport = await prisma.report.findFirst({ where: { postId: bizPost.body.data.id } });
    const dismissAttempt = await agent
      .post(`/api/v1/admin/moderation-queue/${bizReport!.id}/dismiss`)
      .set('Authorization', `Bearer ${csAdmin.accessToken}`);
    expect(dismissAttempt.status).toBe(403);
  });

  it('removing a reported post soft-deletes it — it disappears from the feed but the report stays as an audit record', async () => {
    const cs = await registerVerifiedUser(agent, alumnus);
    const communities = await agent.get('/api/v1/communities/mine').set('Authorization', `Bearer ${cs.accessToken}`);
    const communityId = communities.body.data.department.id;

    const post = await agent
      .post(`/api/v1/communities/${communityId}/posts`)
      .set('Authorization', `Bearer ${cs.accessToken}`)
      .send({ text: 'bad post' });
    await agent.post(`/api/v1/posts/${post.body.data.id}/report`).set('Authorization', `Bearer ${cs.accessToken}`).send({ reason: 'spam' });

    const csAdmin = await createAdmin('DEPT_ADMIN', 'Computer Science', 'csadmin5@diu.edu.bd');
    const report = await prisma.report.findFirst({ where: { postId: post.body.data.id } });
    const remove = await agent
      .post(`/api/v1/admin/moderation-queue/${report!.id}/remove`)
      .set('Authorization', `Bearer ${csAdmin.accessToken}`);
    expect(remove.status).toBe(204);

    const list = await agent.get(`/api/v1/communities/${communityId}/posts`).set('Authorization', `Bearer ${cs.accessToken}`);
    expect(list.body.data.find((p: { id: string }) => p.id === post.body.data.id)).toBeUndefined();

    const resolvedReport = await prisma.report.findUnique({ where: { id: report!.id } });
    expect(resolvedReport?.status).toBe('REMOVED');
  });

  it('DEPT_ADMIN stats are scoped to their department; SUPER_ADMIN sees everyone', async () => {
    await registerVerifiedUser(agent, alumnus);
    await registerVerifiedUser(agent, csAlumnus2);
    await registerVerifiedUser(agent, bizAlumnus);

    const csAdmin = await createAdmin('DEPT_ADMIN', 'Computer Science', 'csadmin6@diu.edu.bd');
    const superAdmin = await createAdmin('SUPER_ADMIN', null, 'super2@diu.edu.bd');

    const csStats = await agent.get('/api/v1/admin/stats').set('Authorization', `Bearer ${csAdmin.accessToken}`);
    expect(csStats.body.data.totalAlumni).toBe(2);

    const superStats = await agent.get('/api/v1/admin/stats').set('Authorization', `Bearer ${superAdmin.accessToken}`);
    // 3 alumni only — admin accounts (even though they have AlumniProfile
    // rows too) never count as "Total Alumni," for either role.
    expect(superStats.body.data.totalAlumni).toBe(3);
  });
});
