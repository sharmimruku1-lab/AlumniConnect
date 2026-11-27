import { avatarFor } from '../../platform/avatar.js';
import { ConflictError, NotFoundError, ValidationError } from '../../platform/errors/AppError.js';
import { notify } from '../notifications/notifications.service.js';
import { emailCommentBatched } from '../email/social.js';
import * as communitiesService from './communities.service.js';
import * as repo from './posts.repository.js';
import type { CreatePostInput } from './posts.schema.js';

interface AuthorLike {
  id: string;
  profile: { fullName: string; avatarUrl: string | null } | null;
}

function authorView(user: AuthorLike) {
  return {
    id: user.id,
    name: user.profile?.fullName ?? '',
    avatar: avatarFor(user.id, user.profile?.fullName, user.profile?.avatarUrl),
  };
}

type PostWithIncludes = NonNullable<Awaited<ReturnType<typeof repo.findPostWithViewerState>>>;

function toPostView(post: PostWithIncludes) {
  const likeCount = post._count.reactions;
  const liked = post.reactions.length > 0;

  let poll = null;
  if (post.poll) {
    const totalVotes = post.poll.options.reduce((sum, o) => sum + o._count.votes, 0);
    poll = {
      options: post.poll.options.map((o) => ({
        id: o.id,
        label: o.label,
        votes: o._count.votes,
        pct: totalVotes > 0 ? Math.round((o._count.votes / totalVotes) * 100) : 0,
      })),
      voted: post.poll.votes.length > 0,
      votedOptionId: post.poll.votes[0]?.pollOptionId ?? null,
    };
  }

  return {
    id: post.id,
    author: authorView(post.author),
    text: post.text,
    isPoll: post.isPoll,
    poll,
    likeCount,
    liked,
    comments: post.comments.map((c) => ({
      id: c.id,
      author: authorView(c.author),
      text: c.text,
      createdAt: c.createdAt,
    })),
    createdAt: post.createdAt,
  };
}

export async function listPosts(userId: string, communityId: string, cursor: string | undefined, limit: number) {
  await communitiesService.assertMembership(userId, communityId);
  const { posts, hasMore } = await repo.listPosts(communityId, userId, cursor, limit);
  return { data: posts.map(toPostView), nextCursor: hasMore ? posts[posts.length - 1]!.id : null };
}

export async function createPost(userId: string, communityId: string, input: CreatePostInput) {
  await communitiesService.assertMembership(userId, communityId);

  const post = input.isPoll
    ? await repo.createPollPost(communityId, userId, input.text, input.options!)
    : await repo.createPost(communityId, userId, input.text);

  const full = await repo.findPostWithViewerState(post.id, userId);
  return toPostView(full!);
}

async function assertCanActOnPost(userId: string, postId: string) {
  const post = await repo.findPostById(postId);
  if (!post) throw new NotFoundError('Post not found');
  await communitiesService.assertMembership(userId, post.communityId);
  return post;
}

export async function likePost(userId: string, postId: string) {
  await assertCanActOnPost(userId, postId);
  await repo.addReaction(postId, userId);
}

export async function unlikePost(userId: string, postId: string) {
  await assertCanActOnPost(userId, postId);
  await repo.removeReaction(postId, userId);
}

export async function addComment(userId: string, postId: string, text: string) {
  const post = await assertCanActOnPost(userId, postId);
  const comment = await repo.createComment(postId, userId, text);

  if (post.authorId !== userId) {
    await notify(post.authorId, 'POST_COMMENT', `${authorView(comment.author).name} commented on your post`, '/app/feed');
    await emailCommentBatched(post.authorId, postId, authorView(comment.author).name);
  }

  return { id: comment.id, author: authorView(comment.author), text: comment.text, createdAt: comment.createdAt };
}

export async function voteInPoll(userId: string, postId: string, optionId: string) {
  const post = await assertCanActOnPost(userId, postId);
  if (!post.isPoll) throw new ValidationError('This post is not a poll');

  const poll = await repo.findPollByPostId(postId);
  if (!poll) throw new NotFoundError('Poll not found');

  const option = poll.options.find((o) => o.id === optionId);
  if (!option) throw new NotFoundError('Poll option not found');

  const existingVote = await repo.findExistingVote(poll.id, userId);
  if (existingVote) throw new ConflictError('You have already voted in this poll');

  await repo.createVote(poll.id, optionId, userId);
}

/**
 * Filing a report lives here (feed), not in the admin module — the admin
 * module depends on feed for post/community lookups when reviewing the
 * queue, so feed can't import back from admin without a circular
 * dependency. admin/moderation.service.ts owns listing/resolving reports;
 * this owns creating them.
 */
export async function reportPost(userId: string, postId: string, reason: string) {
  await assertCanActOnPost(userId, postId);
  await repo.createReport(postId, userId, reason);
}
