import { z } from 'zod';

export const createEventSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(5000),
  location: z.string().trim().min(1).max(200).optional(),
  startAt: z.coerce.date(),
  endAt: z.coerce.date().optional(),
});
export type CreateEventInput = z.infer<typeof createEventSchema>;

export const updateEventSchema = createEventSchema.partial();
export type UpdateEventInput = z.infer<typeof updateEventSchema>;

export const listEventsQuerySchema = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type ListEventsQueryInput = z.infer<typeof listEventsQuerySchema>;

export const rsvpSchema = z.object({
  status: z.enum(['GOING', 'INTERESTED', 'NOT_GOING']),
});
export type RsvpInput = z.infer<typeof rsvpSchema>;
