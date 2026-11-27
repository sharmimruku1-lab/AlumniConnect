import { avatarFor } from '../../platform/avatar.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../platform/errors/AppError.js';
import { notify } from '../notifications/notifications.service.js';
import { scheduleUnreadMessageEmail } from '../email/social.js';
import { findConnectionBetween } from '../network/connections.repository.js';
import * as repo from './messaging.repository.js';

function toParticipantView(user: { id: string; profile: { fullName: string; avatarUrl: string | null } | null }) {
  return {
    id: user.id,
    name: user.profile?.fullName ?? '',
    avatar: avatarFor(user.id, user.profile?.fullName, user.profile?.avatarUrl),
  };
}

type ConversationWithIncludes = Awaited<ReturnType<typeof repo.listConversations>>[number];

function toConversationView(conversation: ConversationWithIncludes, viewerId: string) {
  const other = conversation.userAId === viewerId ? conversation.userB : conversation.userA;
  const lastMessage = conversation.messages[0] ?? null;
  return {
    id: conversation.id,
    participant: toParticipantView(other),
    lastMessage: lastMessage ? { text: lastMessage.text, createdAt: lastMessage.createdAt } : null,
  };
}

async function assertParticipant(conversationId: string, userId: string) {
  const conversation = await repo.findConversationById(conversationId);
  if (!conversation) throw new NotFoundError('Conversation not found');
  if (conversation.userAId !== userId && conversation.userBId !== userId) throw new ForbiddenError();
  return conversation;
}

/**
 * Starting a NEW conversation requires an accepted Connection — this is
 * alumni network messaging (SRS §Module 9), not open DMs. An existing
 * conversation stays usable even if the connection is later removed, since
 * severing message history retroactively isn't a behavior anything asked
 * for.
 */
export async function startConversation(userId: string, recipientId: string) {
  if (userId === recipientId) throw new ValidationError('You cannot message yourself');

  const existing = await repo.findConversationBetween(userId, recipientId);
  if (existing) return existing;

  const connection = await findConnectionBetween(userId, recipientId);
  if (!connection || connection.status !== 'ACCEPTED') {
    throw new ForbiddenError('You can only message people you are connected with');
  }

  return repo.createConversation(userId, recipientId);
}

export async function listConversations(userId: string) {
  const conversations = await repo.listConversations(userId);
  return conversations
    .map((c) => toConversationView(c, userId))
    .sort((a, b) => {
      const aTime = a.lastMessage?.createdAt.getTime() ?? 0;
      const bTime = b.lastMessage?.createdAt.getTime() ?? 0;
      return bTime - aTime;
    });
}

export async function listMessages(userId: string, conversationId: string, input: { cursor?: string; limit: number }) {
  const conversation = await assertParticipant(conversationId, userId);
  await repo.markRead(conversation, userId); // opening the thread counts as reading it
  const { messages, hasMore } = await repo.listMessages(conversationId, input);
  return {
    data: messages.map((m) => ({
      id: m.id,
      text: m.text,
      createdAt: m.createdAt,
      sender: toParticipantView(m.sender),
    })),
    nextCursor: hasMore ? messages[messages.length - 1]!.id : null,
  };
}

export async function sendMessage(userId: string, conversationId: string, text: string) {
  const conversation = await assertParticipant(conversationId, userId);
  const message = await repo.createMessage(conversationId, userId, text);

  const recipientId = conversation.userAId === userId ? conversation.userBId : conversation.userAId;
  await notify(recipientId, 'NEW_MESSAGE', `${toParticipantView(message.sender).name} sent you a message`, '/app/messages');
  scheduleUnreadMessageEmail(message.id);

  return { id: message.id, text: message.text, createdAt: message.createdAt, sender: toParticipantView(message.sender) };
}
