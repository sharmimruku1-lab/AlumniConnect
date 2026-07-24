import { z } from 'zod';

export const jobTypeSchema = z.enum(['FULL_TIME', 'PART_TIME', 'INTERNSHIP', 'CONTRACT']);

export const createJobPostSchema = z.object({
  title: z.string().trim().min(1).max(200),
  company: z.string().trim().min(1).max(200),
  location: z.string().trim().min(1).max(200).optional(),
  type: jobTypeSchema,
  description: z.string().trim().min(1).max(5000),
  applyUrl: z.string().trim().url().optional(),
});
export type CreateJobPostInput = z.infer<typeof createJobPostSchema>;

export const updateJobPostSchema = createJobPostSchema.partial();
export type UpdateJobPostInput = z.infer<typeof updateJobPostSchema>;

export const listJobsQuerySchema = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type ListJobsQueryInput = z.infer<typeof listJobsQuerySchema>;

export const createReferralRequestSchema = z.object({
  message: z.string().trim().min(1).max(1000),
});
export type CreateReferralRequestInput = z.infer<typeof createReferralRequestSchema>;
