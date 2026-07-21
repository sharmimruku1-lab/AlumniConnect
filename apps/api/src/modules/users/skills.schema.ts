import { z } from 'zod';

export const addSkillSchema = z.object({
  name: z.string().trim().min(1).max(100),
  category: z.enum([
    'Programming Languages',
    'Frameworks',
    'Databases',
    'Cloud Platforms',
    'DevOps Tools',
    'Soft Skills',
    'Certifications',
  ]),
  proficiency: z.coerce.number().int().min(0).max(100).default(50),
});
export type AddSkillInput = z.infer<typeof addSkillSchema>;

export const updateSkillSchema = z.object({
  proficiency: z.coerce.number().int().min(0).max(100),
});
export type UpdateSkillInput = z.infer<typeof updateSkillSchema>;
