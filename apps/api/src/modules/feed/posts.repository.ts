import { prisma } from '../../platform/prisma/client.js';

const AUTHOR_SELECT = {
  id: true,
  profile: { select: { fullName: true, avatarUrl: true } },
} as const;

function postInclude(viewerId: string) {
  return {
    author: { select: AUTHOR_SELECT },
    comments: { where: { deletedAt: null }, orderBy: { createdAt: 'asc' as const }, include: { author: { select: AUTHOR_SELECT } } },
    reactions: { where: { userId: viewerId }, select: { id: true } },
    _count: { select: { reactions: true } },
    poll: {
      include: {
        // Total vote count per option (_count) is separate from whether
        // THIS viewer voted for it (the filtered `votes` relation) — the
        // percentage math needs the total, not just the viewer's own vote.
        options: {
          include: {
            _count: { select: { votes: true } },
          },
        },
        votes: { where: { userId: viewerId }, select: { pollOptionId: true } },
      },
    },
  };
}

/** The pinned announcement of a community, if any (shown above the timeline). */
export function findPinnedPost(communityId: string, viewerId: string) {
  return prisma.post.findFirst({
    where: { communityId, deletedAt: null, pinnedAt: { not: null } },
    orderBy: { pinnedAt: 'desc' },
    include: postInclude(viewerId),
  });
}

export async function listPosts(communityId: string, viewerId: string, cursor: string | undefined, limit: number) {
  const posts = await prisma.post.findMany({
    // Moderation-removed posts stay in the DB (audit trail) but never render;
    // the pinned post is listed separately, on top (findPinnedPost).
    where: { communityId, deletedAt: null, pinnedAt: null },
    orderBy: { createdAt: 'desc' },
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: postInclude(viewerId),
  });
  const hasMore = posts.length > limit;
  return { posts: hasMore ? posts.slice(0, limit) : posts, hasMore };
}

export function createPost(communityId: string, authorId: string, text: string) {
  return prisma.post.create({ data: { communityId, authorId, text } });
}

export function createPollPost(communityId: string, authorId: string, text: string, options: string[]) {
  return prisma.post.create({
    data: {
      communityId,
      authorId,
      text,
      isPoll: true,
      poll: { create: { options: { create: options.map((label) => ({ label })) } } },
    },
  });
}

export async function findPostWithViewerState(postId: string, viewerId: string) {
  return prisma.post.findUnique({ where: { id: postId }, include: postInclude(viewerId) });
}

export function findPostById(postId: string) {
  return prisma.post.findUnique({ where: { id: postId } });
}

export function addReaction(postId: string, userId: string) {
  return prisma.reaction.upsert({
    where: { postId_userId: { postId, userId } },
    update: {},
    create: { postId, userId },
  });
}

export function removeReaction(postId: string, userId: string) {
  return prisma.reaction.deleteMany({ where: { postId, userId } });
}

export function createComment(postId: string, authorId: string, text: string) {
  return prisma.comment.create({ data: { postId, authorId, text }, include: { author: { select: AUTHOR_SELECT } } });
}

export function findPollByPostId(postId: string) {
  return prisma.poll.findUnique({ where: { postId }, include: { options: true } });
}

export function findPollOptionById(optionId: string) {
  return prisma.pollOption.findUnique({ where: { id: optionId } });
}

export function findExistingVote(pollId: string, userId: string) {
  return prisma.pollVote.findUnique({ where: { pollId_userId: { pollId, userId } } });
}

export function createVote(pollId: string, pollOptionId: string, userId: string) {
  return prisma.pollVote.create({ data: { pollId, pollOptionId, userId } });
}

export function findReportByPostAndReporter(postId: string, reporterId: string) {
  return prisma.report.findFirst({ where: { postId, reporterId }, select: { id: true } });
}

export function createReport(postId: string, reporterId: string, reason: string) {
  return prisma.report.create({ data: { postId, reporterId, reason } });
}
