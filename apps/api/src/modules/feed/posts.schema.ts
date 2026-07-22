import { z } from 'zod';

export const createPostSchema = z
  .object({
    text: z.string().trim().min(1).max(3000),
    isPoll: z.boolean().default(false),
    options: z.array(z.string().trim().min(1).max(100)).min(2).max(6).optional(),
  })
  .refine((v) => !v.isPoll || (v.options && v.options.length >= 2), {
    message: 'A poll needs at least 2 options',
    path: ['options'],
  });
export type CreatePostInput = z.infer<typeof createPostSchema>;

export const createCommentSchema = z.object({
  text: z.string().trim().min(1).max(1000),
});
export type CreateCommentInput = z.infer<typeof createCommentSchema>;

export const voteSchema = z.object({
  optionId: z.string().uuid(),
});
export type VoteInput = z.infer<typeof voteSchema>;

export const listPostsQuerySchema = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type ListPostsQueryInput = z.infer<typeof listPostsQuerySchema>;
