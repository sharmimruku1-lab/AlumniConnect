import { prisma } from '../../platform/prisma/client.js';

const PARTICIPANT_SELECT = {
  id: true,
  profile: { select: { fullName: true, avatarUrl: true } },
} as const;

export function findConversationBetween(userA: string, userB: string) {
  return prisma.conversation.findFirst({
    where: {
      OR: [
        { userAId: userA, userBId: userB },
        { userAId: userB, userBId: userA },
      ],
    },
  });
}

export function createConversation(userA: string, userB: string) {
  return prisma.conversation.create({ data: { userAId: userA, userBId: userB } });
}

export function findConversationById(id: string) {
  return prisma.conversation.findUnique({ where: { id } });
}

/**
 * Conversations the user participates in, each with its other participant
 * and latest message. Ordering by last-message-time happens in the service
 * layer, not here — Prisma can't order by a relation's own field, and at
 * demo scale sorting a handful of rows in JS is simpler than a raw query.
 */
export function listConversations(userId: string) {
  return prisma.conversation.findMany({
    where: { OR: [{ userAId: userId }, { userBId: userId }] },
    include: {
      userA: { select: PARTICIPANT_SELECT },
      userB: { select: PARTICIPANT_SELECT },
      messages: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });
}

export async function listMessages(conversationId: string, params: { cursor?: string; limit: number }) {
  const messages = await prisma.message.findMany({
    where: { conversationId },
    orderBy: { createdAt: 'desc' },
    take: params.limit + 1,
    ...(params.cursor ? { cursor: { id: params.cursor }, skip: 1 } : {}),
    include: { sender: { select: PARTICIPANT_SELECT } },
  });
  const hasMore = messages.length > params.limit;
  return { messages: hasMore ? messages.slice(0, params.limit) : messages, hasMore };
}

export function markRead(conversation: { id: string; userAId: string }, userId: string) {
  return prisma.conversation.update({
    where: { id: conversation.id },
    data: conversation.userAId === userId ? { userALastReadAt: new Date() } : { userBLastReadAt: new Date() },
  });
}

export function createMessage(conversationId: string, senderId: string, text: string) {
  return prisma.message.create({
    data: { conversationId, senderId, text },
    include: { sender: { select: PARTICIPANT_SELECT } },
  });
}
