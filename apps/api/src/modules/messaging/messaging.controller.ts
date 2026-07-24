import type { Request, Response } from 'express';
import { ValidationError } from '../../platform/errors/AppError.js';
import * as messagingService from './messaging.service.js';
import type { ListMessagesQueryInput, SendMessageInput, StartConversationInput } from './messaging.schema.js';
import { listMessagesQuerySchema } from './messaging.schema.js';

function requireParam(req: Request, name: string): string {
  const value = req.params[name];
  if (!value) throw new ValidationError(`${name} param is required`);
  return value;
}

export async function listConversationsHandler(req: Request, res: Response) {
  const conversations = await messagingService.listConversations(req.user!.sub);
  res.status(200).json({ data: conversations });
}

export async function startConversationHandler(req: Request, res: Response) {
  const { recipientId } = req.body as StartConversationInput;
  const conversation = await messagingService.startConversation(req.user!.sub, recipientId);
  res.status(201).json({ data: conversation });
}

export async function listMessagesHandler(req: Request, res: Response) {
  const id = requireParam(req, 'id');
  const query = listMessagesQuerySchema.parse(req.query) as ListMessagesQueryInput;
  const result = await messagingService.listMessages(req.user!.sub, id, query);
  res.status(200).json({ data: result.data, pageInfo: { nextCursor: result.nextCursor, hasMore: !!result.nextCursor } });
}

export async function sendMessageHandler(req: Request, res: Response) {
  const id = requireParam(req, 'id');
  const { text } = req.body as SendMessageInput;
  const message = await messagingService.sendMessage(req.user!.sub, id, text);
  res.status(201).json({ data: message });
}
