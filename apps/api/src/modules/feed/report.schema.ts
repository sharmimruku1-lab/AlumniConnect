import { z } from 'zod';

export const reportPostSchema = z.object({
  reason: z.string().trim().min(1).max(500),
});
export type ReportPostInput = z.infer<typeof reportPostSchema>;
