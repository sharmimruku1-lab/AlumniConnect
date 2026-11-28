import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import {
  buildAgent,
  createAdminFixture,
  ensureBatch,
  ensureUniversity,
  flushRedis,
  latestMailTo,
  registerVerifiedUser,
  truncateAll,
  type RegisterPayload,
} from './helpers.js';

const agent = buildAgent();
const auth = (u: { accessToken: string }) => ({ Authorization: `Bearer ${u.accessToken}` });
const member = (name: string, department: string, batch?: number): RegisterPayload => ({
  name,
  email: `${name.toLowerCase().replace(/\s+/g, '.')}@diu.edu.bd`,
  department,
  gradYear: '2022',
  password: 'password123',
  batch,
});
const mine = async (u: { accessToken: string }) => (await agent.get('/api/v1/communities/mine').set(auth(u))).body.data;

/**
 * Batches belong to a department ("51st batch"); department admins create them
 * and pick moderators; a moderator is an ordinary member with powers over
 * their batch only. The isolation rules are the important part.
 */
describe('batches and batch moderators', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  describe('managing batches (department admin)', () => {
    it('creates, lists, renumbers, archives and deletes batches of their own department only', async () => {
      const cs = await createAdminFixture('DEPT_ADMIN', 'Computer Science', 'csadmin@diu.edu.bd');
      const biz = await createAdminFixture('DEPT_ADMIN', 'Business', 'bizadmin@diu.edu.bd');

      const created = await agent.post('/api/v1/admin/batches').set(cs.auth).send({ number: 51, graduationYear: 2024 });
      expect(created.status).toBe(201);
      expect(created.body.data.label).toBe('51st batch');
      expect((await agent.post('/api/v1/admin/batches').set(cs.auth).send({ number: 51 })).status).toBe(409);
      // The same number in another department is a different batch.
      expect((await agent.post('/api/v1/admin/batches').set(biz.auth).send({ number: 51 })).status).toBe(201);

      const list = await agent.get('/api/v1/admin/batches').set(cs.auth);
      expect(list.body.data.batches.map((b: { label: string }) => b.label)).toEqual(['51st batch']);

      const id = created.body.data.id;
      expect((await agent.patch(`/api/v1/admin/batches/${id}`).set(biz.auth).send({ number: 52 })).status).toBe(404); // not theirs
      expect((await agent.patch(`/api/v1/admin/batches/${id}`).set(cs.auth).send({ number: 62 })).body.data.label).toBe('62nd batch');

      // Archived batches disappear from the public (registration) list.
      await agent.patch(`/api/v1/admin/batches/${id}`).set(cs.auth).send({ archived: true });
      const pub = await agent.get('/api/v1/public/batches').query({ department: 'Computer Science' });
      expect(pub.body.data).toEqual([]);

      expect((await agent.delete(`/api/v1/admin/batches/${id}`).set(cs.auth)).status).toBe(204); // empty: can delete
    });

    it('a super admin and members cannot manage batches', async () => {
      const sa = await createAdminFixture('SUPER_ADMIN', null, 'sa@diu.edu.bd');
      const m = await registerVerifiedUser(agent, member('Mia Member', 'Computer Science'));
      expect((await agent.get('/api/v1/admin/batches').set(sa.auth)).status).toBe(403);
      expect((await agent.post('/api/v1/admin/batches').set(auth(m)).send({ number: 1 })).status).toBe(403);
    });

    it('a batch with members cannot be deleted — only archived', async () => {
      const cs = await createAdminFixture('DEPT_ADMIN', 'Computer Science', 'csadmin@diu.edu.bd');
      await registerVerifiedUser(agent, member('Ari One', 'Computer Science', 51));
      const batch = await ensureBatch('Computer Science', 51);
      const res = await agent.delete(`/api/v1/admin/batches/${batch.id}`).set(cs.auth);
      expect(res.status).toBe(409);
      expect(res.body.error.message).toMatch(/Archive it instead/);
    });

    it('renaming the department carries its batches (and their feeds) along', async () => {
      const sa = await createAdminFixture('SUPER_ADMIN', null, 'sa@diu.edu.bd');
      const m = await registerVerifiedUser(agent, member('Ari One', 'Design', 51));
      const before = await mine(m);
      const dept = await prisma.department.findFirstOrThrow({ where: { name: 'Design' } });
      await agent.patch(`/api/v1/admin/departments/${dept.id}`).set(sa.auth).send({ name: 'Product Design' });
      expect(await prisma.batch.count({ where: { department: 'Product Design' } })).toBe(1);
      const after = await mine(m);
      expect(after.batch.id).toBe(before.batch.id); // same feed, nothing lost
    });
  });

  describe('which batch a member is in', () => {
    it('registration takes a batch of the chosen department only', async () => {
      const bizBatch = await ensureBatch('Business', 51);
      const res = await agent.post('/api/v1/auth/register').send({
        name: 'Wrong Batch', email: 'wrong@diu.edu.bd', department: 'Computer Science', gradYear: '2022', password: 'password123', batchId: bizBatch.id,
      });
      expect(res.status).toBe(400);
    });

    it('a member without a batch can pick it once; after that only their department admin can move them', async () => {
      const b51 = await ensureBatch('Computer Science', 51);
      const b52 = await ensureBatch('Computer Science', 52);
      const biz51 = await ensureBatch('Business', 51);
      const m = await registerVerifiedUser(agent, member('Nia New', 'Computer Science'));
      expect((await mine(m)).batch).toBeNull();

      expect((await agent.patch('/api/v1/me').set(auth(m)).send({ batchId: biz51.id })).status).toBe(400); // another department's
      const picked = await agent.patch('/api/v1/me').set(auth(m)).send({ batchId: b51.id });
      expect(picked.status).toBe(200);
      expect(picked.body.data.batch).toBe('51st batch');
      expect((await agent.patch('/api/v1/me').set(auth(m)).send({ batchId: b52.id })).status).toBe(403);

      const cs = await createAdminFixture('DEPT_ADMIN', 'Computer Science', 'csadmin@diu.edu.bd');
      expect((await agent.put(`/api/v1/admin/users/${m.userId}/batch`).set(cs.auth).send({ batchId: b52.id })).status).toBe(204);
      expect((await mine(m)).batch.label).toBe('52nd batch');
      const filtered = await agent.get('/api/v1/admin/users').query({ batch: b52.id }).set(cs.auth);
      expect(filtered.body.data.map((u: { name: string }) => u.name)).toEqual(['Nia New']);
    });

    it('batch feeds are private to the batch: not other batches, not the same number in another department', async () => {
      const a = await registerVerifiedUser(agent, member('Cs Fiftyone', 'Computer Science', 51));
      const b = await registerVerifiedUser(agent, member('Cs Fiftytwo', 'Computer Science', 52));
      const c = await registerVerifiedUser(agent, member('Biz Fiftyone', 'Business', 51));
      const feed = (await mine(a)).batch.id;
      expect((await agent.get(`/api/v1/communities/${feed}/posts`).set(auth(a))).status).toBe(200);
      expect((await agent.get(`/api/v1/communities/${feed}/posts`).set(auth(b))).status).toBe(403);
      expect((await agent.get(`/api/v1/communities/${feed}/posts`).set(auth(c))).status).toBe(403);
    });
  });

  describe('choosing moderators', () => {
    it('picks an existing member from a drop-down list (batch members first); they are emailed and notified', async () => {
      const cs = await createAdminFixture('DEPT_ADMIN', 'Computer Science', 'csadmin@diu.edu.bd');
      const inBatch = await registerVerifiedUser(agent, member('Zed Inbatch', 'Computer Science', 51));
      await registerVerifiedUser(agent, member('Abe Otherbatch', 'Computer Science', 52));
      await registerVerifiedUser(agent, member('Bob Business', 'Business', 51));
      await registerVerifiedUser(agent, member('Pat Pending', 'Computer Science', 51), { approve: false });
      const batch = await ensureBatch('Computer Science', 51);

      const candidates = await agent.get(`/api/v1/admin/batches/${batch.id}/candidates`).set(cs.auth);
      // Batch members first, then the rest of the department; no other departments, nobody pending.
      expect(candidates.body.data.map((c: { name: string }) => c.name)).toEqual(['Zed Inbatch', 'Abe Otherbatch']);

      const add = await agent.post(`/api/v1/admin/batches/${batch.id}/moderators`).set(cs.auth).send({ userId: inBatch.userId });
      expect(add.status).toBe(204);
      expect(latestMailTo('zed.inbatch@diu.edu.bd', "You're now a moderator of the 51st batch")).toBeDefined();
      expect(await prisma.notification.count({ where: { userId: inBatch.userId, type: 'MODERATOR_UPDATE' } })).toBe(1);
      expect((await agent.post(`/api/v1/admin/batches/${batch.id}/moderators`).set(cs.auth).send({ userId: inBatch.userId })).status).toBe(409);

      const me = await agent.get('/api/v1/me').set(auth(inBatch));
      expect(me.body.data.moderates).toEqual(['51st batch']);
      expect((await mine(inBatch)).batch.canModerate).toBe(true);

      const list = await agent.get('/api/v1/admin/batches').set(cs.auth);
      const b51 = list.body.data.batches.find((b: { label: string }) => b.label === '51st batch');
      expect(b51.moderators.map((m: { name: string }) => m.name)).toEqual(['Zed Inbatch']);
    });

    it('a batch can have several moderators; pending members, other departments and archived batches are refused', async () => {
      const cs = await createAdminFixture('DEPT_ADMIN', 'Computer Science', 'csadmin@diu.edu.bd');
      const a = await registerVerifiedUser(agent, member('Ann A', 'Computer Science', 51));
      const b = await registerVerifiedUser(agent, member('Ben B', 'Computer Science', 51));
      const pending = await registerVerifiedUser(agent, member('Pia P', 'Computer Science', 51), { approve: false });
      const other = await registerVerifiedUser(agent, member('Oz Other', 'Business', 51));
      const batch = await ensureBatch('Computer Science', 51);
      const add = (userId: string) => agent.post(`/api/v1/admin/batches/${batch.id}/moderators`).set(cs.auth).send({ userId });

      expect((await add(a.userId)).status).toBe(204);
      expect((await add(b.userId)).status).toBe(204);
      expect((await add(pending.userId)).status).toBe(409);
      expect((await add(other.userId)).status).toBe(404);

      const archived = await ensureBatch('Computer Science', 40);
      await prisma.batch.update({ where: { id: archived.id }, data: { archivedAt: new Date() } });
      expect((await agent.post(`/api/v1/admin/batches/${archived.id}/moderators`).set(cs.auth).send({ userId: a.userId })).status).toBe(409);
    });

    it('removing a moderator, moving them to another batch, or suspending them ends their powers at once', async () => {
      const cs = await createAdminFixture('DEPT_ADMIN', 'Computer Science', 'csadmin@diu.edu.bd');
      const mod = await registerVerifiedUser(agent, member('Mo Mod', 'Computer Science', 51));
      const batch = await ensureBatch('Computer Science', 51);
      const b52 = await ensureBatch('Computer Science', 52);
      const addMod = () => agent.post(`/api/v1/admin/batches/${batch.id}/moderators`).set(cs.auth).send({ userId: mod.userId });

      await addMod();
      expect((await agent.get('/api/v1/moderation/approvals').set(auth(mod))).status).toBe(200);
      await agent.delete(`/api/v1/admin/batches/${batch.id}/moderators/${mod.userId}`).set(cs.auth);
      expect((await agent.get('/api/v1/moderation/approvals').set(auth(mod))).status).toBe(403);
      expect(latestMailTo('mo.mod@diu.edu.bd', "no longer a moderator")).toBeDefined();

      await addMod();
      await agent.put(`/api/v1/admin/users/${mod.userId}/batch`).set(cs.auth).send({ batchId: b52.id });
      expect(await prisma.batchModerator.count({ where: { userId: mod.userId } })).toBe(0);

      await agent.put(`/api/v1/admin/users/${mod.userId}/batch`).set(cs.auth).send({ batchId: batch.id });
      await addMod();
      await prisma.user.update({ where: { id: mod.userId }, data: { status: 'SUSPENDED' } });
      expect((await agent.get('/api/v1/moderation/approvals').set(auth(mod))).status).toBe(403);
    });
  });

  describe('what a moderator can do — only for their batch', () => {
    async function setup() {
      const csAdmin = await createAdminFixture('DEPT_ADMIN', 'Computer Science', 'csadmin@diu.edu.bd');
      const mod = await registerVerifiedUser(agent, member('Mo Mod', 'Computer Science', 51));
      const classmate = await registerVerifiedUser(agent, member('Cal Classmate', 'Computer Science', 51));
      const batch = await ensureBatch('Computer Science', 51);
      await agent.post(`/api/v1/admin/batches/${batch.id}/moderators`).set(csAdmin.auth).send({ userId: mod.userId });
      return { csAdmin, mod, classmate, batch };
    }

    it('sees and approves sign-ups for their batch only, and flags (not rejects) the doubtful ones to the admin', async () => {
      const { csAdmin, mod } = await setup();
      const mine51 = await registerVerifiedUser(agent, member('New Fiftyone', 'Computer Science', 51), { approve: false });
      const doubtful = await registerVerifiedUser(agent, member('Dee Doubtful', 'Computer Science', 51), { approve: false });
      const other52 = await registerVerifiedUser(agent, member('New Fiftytwo', 'Computer Science', 52), { approve: false });
      const biz51 = await registerVerifiedUser(agent, member('Biz Fiftyone', 'Business', 51), { approve: false });

      // The moderator was told about the new sign-ups in the app.
      expect(await prisma.notification.count({ where: { userId: mod.userId, message: { contains: 'waiting for approval' } } })).toBe(2);

      const queue = await agent.get('/api/v1/moderation/approvals').set(auth(mod));
      expect(queue.body.data.map((u: { name: string }) => u.name).sort()).toEqual(['Dee Doubtful', 'New Fiftyone']);

      expect((await agent.post(`/api/v1/moderation/approvals/${mine51.userId}/approve`).set(auth(mod))).status).toBe(204);
      expect(latestMailTo('new.fiftyone@diu.edu.bd', 'approved')).toBeDefined();
      expect((await prisma.user.findUniqueOrThrow({ where: { id: mine51.userId } })).reviewedById).toBe(mod.userId);

      expect((await agent.post(`/api/v1/moderation/approvals/${other52.userId}/approve`).set(auth(mod))).status).toBe(403);
      expect((await agent.post(`/api/v1/moderation/approvals/${biz51.userId}/approve`).set(auth(mod))).status).toBe(403);
      // Moderators can't reject, and admin endpoints are not theirs.
      expect((await agent.post(`/api/v1/admin/verification-queue/${doubtful.userId}/reject`).set(auth(mod))).status).toBe(403);

      expect((await agent.post(`/api/v1/moderation/approvals/${doubtful.userId}/flag`).set(auth(mod)).send({ note: 'Not in our batch list' })).status).toBe(204);
      const adminQueue = await agent.get('/api/v1/admin/verification-queue').set(csAdmin.auth);
      const flagged = adminQueue.body.data.find((u: { id: string }) => u.id === doubtful.userId);
      expect(flagged.flag).toMatchObject({ by: 'Mo Mod', note: 'Not in our batch list' });
      expect(flagged.batch).toBe('51st batch');
    });

    it('handles reports in their batch feed, removes posts and comments, and pins one announcement', async () => {
      const { mod, classmate, csAdmin } = await setup();
      const feed = (await mine(classmate)).batch.id;
      const deptFeed = (await mine(classmate)).department.id;
      const post = (text: string) => agent.post(`/api/v1/communities/${feed}/posts`).set(auth(classmate)).send({ text }).then((r) => r.body.data.id as string);

      const spam = await post('Buy cheap followers');
      const notice = await post('Reunion on Friday!');
      const other = await post('Hello batch');
      const deptPost = (await agent.post(`/api/v1/communities/${deptFeed}/posts`).set(auth(classmate)).send({ text: 'Department post' })).body.data.id;

      await agent.post(`/api/v1/posts/${spam}/report`).set(auth(mod)).send({ reason: 'spam' });
      const duplicate = await agent.post(`/api/v1/posts/${spam}/report`).set(auth(mod)).send({ reason: 'spam again' });
      expect(duplicate.status).toBe(409);
      expect(duplicate.body.error.message).toMatch(/already reported/i);

      await agent.post(`/api/v1/posts/${deptPost}/report`).set(auth(mod)).send({ reason: 'off topic' });
      const reports = await agent.get('/api/v1/moderation/reports').set(auth(mod));
      // Batch-feed reports and department-feed posts by batch members both show up.
      expect(reports.body.data.map((r: { post: { id: string } }) => r.post.id).sort()).toEqual([spam, deptPost].sort());
      const batchReport = reports.body.data.find((r: { post: { id: string } }) => r.post.id === spam);
      const deptReport = reports.body.data.find((r: { post: { id: string }; canRemove: boolean }) => r.post.id === deptPost);
      expect(batchReport.canRemove).toBe(true);
      expect(deptReport.canRemove).toBe(true);

      expect((await agent.post(`/api/v1/moderation/reports/${batchReport.id}/remove`).set(auth(mod))).status).toBe(204);
      // Direct remove from the feed menu stays batch-feed only; report review can remove either.
      expect((await agent.post(`/api/v1/moderation/posts/${deptPost}/remove`).set(auth(mod))).status).toBe(403);
      expect((await agent.post(`/api/v1/moderation/reports/${deptReport.id}/remove`).set(auth(mod))).status).toBe(204);

      const comment = (await agent.post(`/api/v1/posts/${other}/comments`).set(auth(classmate)).send({ text: 'rude comment' })).body.data.id;
      expect((await agent.post(`/api/v1/moderation/comments/${comment}/remove`).set(auth(mod))).status).toBe(204);

      expect((await agent.post(`/api/v1/moderation/posts/${notice}/pin`).set(auth(mod))).status).toBe(204);
      const timeline = (await agent.get(`/api/v1/communities/${feed}/posts`).set(auth(classmate))).body.data;
      expect(timeline.map((p: { text: string }) => p.text)).toEqual(['Reunion on Friday!', 'Hello batch']); // pinned first, spam gone
      expect(timeline[0].pinned).toBe(true);
      expect(timeline[1].comments).toEqual([]);

      // Pinning another post replaces the pin.
      await agent.post(`/api/v1/moderation/posts/${other}/pin`).set(auth(mod));
      expect(await prisma.post.count({ where: { communityId: feed, pinnedAt: { not: null } } })).toBe(1);

      // A plain member can't do any of it.
      expect((await agent.post(`/api/v1/moderation/posts/${notice}/pin`).set(auth(classmate))).status).toBe(403);

      // The department admin can read what the moderator did; the super admin sees only that something happened.
      const activity = await agent.get('/api/v1/admin/batch-activity').set(csAdmin.auth);
      const actions = activity.body.data.map((a: { action: string }) => a.action);
      expect(actions).toEqual(expect.arrayContaining(['POST_REMOVED', 'COMMENT_REMOVED', 'POST_PINNED', 'MODERATOR_ADDED']));
      const removal = activity.body.data.find((a: { action: string }) => a.action === 'POST_REMOVED');
      expect(removal).toMatchObject({ actor: 'Mo Mod', actorIsModerator: true, target: 'Cal Classmate' });

      const sa = await createAdminFixture('SUPER_ADMIN', null, 'sa@diu.edu.bd');
      const saFeed = await agent.get('/api/v1/admin/audit-log').set(sa.auth);
      expect(saFeed.body.data.find((a: { action: string }) => a.action === 'POST_REMOVED')).toBeUndefined();
      const saAdded = saFeed.body.data.find((a: { action: string }) => a.action === 'MODERATOR_ADDED');
      expect(saAdded).toMatchObject({ target: null, details: null }); // who the member is stays hidden
    });

    it('lists the members of their batch, with moderators marked; never another batch', async () => {
      const { mod, batch } = await setup();
      const other = await ensureBatch('Computer Science', 52);
      const members = await agent.get(`/api/v1/moderation/batches/${batch.id}/members`).set(auth(mod));
      expect(members.body.data.map((m: { name: string; isModerator: boolean }) => [m.name, m.isModerator])).toEqual([
        ['Cal Classmate', false],
        ['Mo Mod', true],
      ]);
      expect((await agent.get(`/api/v1/moderation/batches/${other.id}/members`).set(auth(mod))).status).toBe(403);

      const summary = await agent.get('/api/v1/moderation/me').set(auth(mod));
      expect(summary.body.data.batches).toEqual([expect.objectContaining({ label: '51st batch', memberCount: 2, pendingCount: 0, openReports: 0 })]);
    });

    it('moderator badges show in the batch feed and on the profile', async () => {
      const { mod, classmate } = await setup();
      const feed = (await mine(mod)).batch.id;
      await agent.post(`/api/v1/communities/${feed}/posts`).set(auth(mod)).send({ text: 'Welcome all' });
      const timeline = (await agent.get(`/api/v1/communities/${feed}/posts`).set(auth(classmate))).body.data;
      expect(timeline[0].author.isModerator).toBe(true);
      const profile = await agent.get(`/api/v1/alumni/${mod.userId}`).set(auth(classmate));
      expect(profile.body.data).toMatchObject({ batch: '51st batch', moderates: ['51st batch'] });
    });
  });
});
