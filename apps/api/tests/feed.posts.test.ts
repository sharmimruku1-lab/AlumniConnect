import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import { buildAgent, ensureUniversity, flushRedis, registerVerifiedUser, truncateAll } from './helpers.js';

const agent = buildAgent();

const userA = { name: 'Feed A', email: 'feed.a@diu.edu.bd', department: 'Computer Science', gradYear: '2020', password: 'password123', batch: 51 };
const userSameDept = { name: 'Feed Same Dept', email: 'feed.samedept@diu.edu.bd', department: 'Computer Science', gradYear: '2018', password: 'password123' };
const userOtherDept = { name: 'Feed Other Dept', email: 'feed.otherdept@diu.edu.bd', department: 'Business', gradYear: '2020', password: 'password123' };

async function getDeptCommunityId(token: string) {
  const res = await agent.get('/api/v1/communities/mine').set('Authorization', `Bearer ${token}`);
  return res.body.data.department.id as string;
}

describe('feed/posts', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  it('GET /communities/mine lazily creates department + batch communities, idempotently', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const first = await agent.get('/api/v1/communities/mine').set('Authorization', `Bearer ${a.accessToken}`);
    expect(first.status).toBe(200);
    expect(first.body.data.department.department).toBe('Computer Science');
    expect(first.body.data.batch).toMatchObject({ number: 51, label: '51st batch', canModerate: false });

    const second = await agent.get('/api/v1/communities/mine').set('Authorization', `Bearer ${a.accessToken}`);
    expect(second.body.data.department.id).toBe(first.body.data.department.id); // same row, not a duplicate

    const count = await prisma.community.count();
    expect(count).toBe(2); // exactly one department + one batch community, not more
  });

  it('a user in the same department CAN read and post in that department community', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const same = await registerVerifiedUser(agent, userSameDept);
    const communityId = await getDeptCommunityId(a.accessToken);

    const post = await agent
      .post(`/api/v1/communities/${communityId}/posts`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ text: 'Hello CS department' });
    expect(post.status).toBe(201);

    const read = await agent
      .get(`/api/v1/communities/${communityId}/posts`)
      .set('Authorization', `Bearer ${same.accessToken}`);
    expect(read.status).toBe(200);
    expect(read.body.data).toHaveLength(1);
    expect(read.body.data[0].text).toBe('Hello CS department');
  });

  it('a user from a DIFFERENT department CANNOT read or post in a department community (private community, non-negotiable test #4)', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const outsider = await registerVerifiedUser(agent, userOtherDept);
    const communityId = await getDeptCommunityId(a.accessToken);

    const readAttempt = await agent
      .get(`/api/v1/communities/${communityId}/posts`)
      .set('Authorization', `Bearer ${outsider.accessToken}`);
    expect(readAttempt.status).toBe(403);

    const postAttempt = await agent
      .post(`/api/v1/communities/${communityId}/posts`)
      .set('Authorization', `Bearer ${outsider.accessToken}`)
      .send({ text: 'I should not be able to post here' });
    expect(postAttempt.status).toBe(403);
  });

  it('like/unlike toggles and likeCount reflects it', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const communityId = await getDeptCommunityId(a.accessToken);
    const post = await agent
      .post(`/api/v1/communities/${communityId}/posts`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ text: 'Like me' });
    const postId = post.body.data.id;
    expect(post.body.data.likeCount).toBe(0);
    expect(post.body.data.liked).toBe(false);

    await agent.post(`/api/v1/posts/${postId}/like`).set('Authorization', `Bearer ${a.accessToken}`);
    let list = await agent.get(`/api/v1/communities/${communityId}/posts`).set('Authorization', `Bearer ${a.accessToken}`);
    expect(list.body.data[0].likeCount).toBe(1);
    expect(list.body.data[0].liked).toBe(true);

    // Liking twice is idempotent (upsert), not double-counted.
    await agent.post(`/api/v1/posts/${postId}/like`).set('Authorization', `Bearer ${a.accessToken}`);
    list = await agent.get(`/api/v1/communities/${communityId}/posts`).set('Authorization', `Bearer ${a.accessToken}`);
    expect(list.body.data[0].likeCount).toBe(1);

    await agent.delete(`/api/v1/posts/${postId}/like`).set('Authorization', `Bearer ${a.accessToken}`);
    list = await agent.get(`/api/v1/communities/${communityId}/posts`).set('Authorization', `Bearer ${a.accessToken}`);
    expect(list.body.data[0].likeCount).toBe(0);
    expect(list.body.data[0].liked).toBe(false);
  });

  it('adding a comment appears in the post', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const communityId = await getDeptCommunityId(a.accessToken);
    const post = await agent
      .post(`/api/v1/communities/${communityId}/posts`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ text: 'Comment on this' });

    const comment = await agent
      .post(`/api/v1/posts/${post.body.data.id}/comments`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ text: 'First comment' });
    expect(comment.status).toBe(201);

    const list = await agent.get(`/api/v1/communities/${communityId}/posts`).set('Authorization', `Bearer ${a.accessToken}`);
    expect(list.body.data[0].comments).toHaveLength(1);
    expect(list.body.data[0].comments[0].text).toBe('First comment');
  });

  it('cannot comment on or like a post in a community you are not a member of', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const outsider = await registerVerifiedUser(agent, userOtherDept);
    const communityId = await getDeptCommunityId(a.accessToken);
    const post = await agent
      .post(`/api/v1/communities/${communityId}/posts`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ text: 'CS-only post' });
    const postId = post.body.data.id;

    const likeAttempt = await agent.post(`/api/v1/posts/${postId}/like`).set('Authorization', `Bearer ${outsider.accessToken}`);
    expect(likeAttempt.status).toBe(403);

    const commentAttempt = await agent
      .post(`/api/v1/posts/${postId}/comments`)
      .set('Authorization', `Bearer ${outsider.accessToken}`)
      .send({ text: 'sneaking in' });
    expect(commentAttempt.status).toBe(403);
  });

  it('poll creation and voting: percentages compute correctly, one vote per user', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const same = await registerVerifiedUser(agent, userSameDept);
    const communityId = await getDeptCommunityId(a.accessToken);

    const poll = await agent
      .post(`/api/v1/communities/${communityId}/posts`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ text: 'Pick one', isPoll: true, options: ['Option A', 'Option B'] });
    expect(poll.status).toBe(201);
    const postId = poll.body.data.id;
    const optionA = poll.body.data.poll.options[0].id;
    const optionB = poll.body.data.poll.options[1].id;

    await agent.post(`/api/v1/posts/${postId}/vote`).set('Authorization', `Bearer ${a.accessToken}`).send({ optionId: optionA });
    await agent.post(`/api/v1/posts/${postId}/vote`).set('Authorization', `Bearer ${same.accessToken}`).send({ optionId: optionA });

    const list = await agent.get(`/api/v1/communities/${communityId}/posts`).set('Authorization', `Bearer ${a.accessToken}`);
    const options = list.body.data[0].poll.options;
    expect(options.find((o: { id: string }) => o.id === optionA).votes).toBe(2);
    expect(options.find((o: { id: string }) => o.id === optionA).pct).toBe(100);
    expect(options.find((o: { id: string }) => o.id === optionB).votes).toBe(0);
    expect(list.body.data[0].poll.voted).toBe(true);
    expect(list.body.data[0].poll.votedOptionId).toBe(optionA);
  });

  it('rejects voting twice in the same poll', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const communityId = await getDeptCommunityId(a.accessToken);
    const poll = await agent
      .post(`/api/v1/communities/${communityId}/posts`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ text: 'Pick one', isPoll: true, options: ['A', 'B'] });
    const postId = poll.body.data.id;
    const optionA = poll.body.data.poll.options[0].id;

    await agent.post(`/api/v1/posts/${postId}/vote`).set('Authorization', `Bearer ${a.accessToken}`).send({ optionId: optionA });
    const second = await agent
      .post(`/api/v1/posts/${postId}/vote`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ optionId: optionA });
    expect(second.status).toBe(409);
  });

  it('rejects a poll with fewer than 2 options', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const communityId = await getDeptCommunityId(a.accessToken);
    const res = await agent
      .post(`/api/v1/communities/${communityId}/posts`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ text: 'Bad poll', isPoll: true, options: ['Only one'] });
    expect(res.status).toBe(400);
  });

  it('rejects voting on a post that is not a poll', async () => {
    const a = await registerVerifiedUser(agent, userA);
    const communityId = await getDeptCommunityId(a.accessToken);
    const post = await agent
      .post(`/api/v1/communities/${communityId}/posts`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ text: 'Not a poll' });

    const res = await agent
      .post(`/api/v1/posts/${post.body.data.id}/vote`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ optionId: '00000000-0000-0000-0000-000000000000' });
    expect(res.status).toBe(400);
  });
});
