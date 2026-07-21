import { z } from 'zod';

export const createCareerEntrySchema = z.object({
  company: z.string().trim().min(1).max(200),
  position: z.string().trim().min(1).max(200),
  employmentType: z
    .enum(['FULL_TIME', 'PART_TIME', 'INTERNSHIP', 'CONTRACT', 'FREELANCE'])
    .optional(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date().optional(),
  description: z.string().trim().max(2000).optional(),
});
export type CreateCareerEntryInput = z.infer<typeof createCareerEntrySchema>;

export const updateCareerEntrySchema = createCareerEntrySchema.partial();
export type UpdateCareerEntryInput = z.infer<typeof updateCareerEntrySchema>;
