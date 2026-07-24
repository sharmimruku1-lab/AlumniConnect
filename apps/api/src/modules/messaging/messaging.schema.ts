import { z } from 'zod';

export const startConversationSchema = z.object({
  recipientId: z.string().uuid(),
});
export type StartConversationInput = z.infer<typeof startConversationSchema>;

export const sendMessageSchema = z.object({
  text: z.string().trim().min(1).max(2000),
});
export type SendMessageInput = z.infer<typeof sendMessageSchema>;

export const listMessagesQuerySchema = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(30),
});
export type ListMessagesQueryInput = z.infer<typeof listMessagesQuerySchema>;
