import { z } from 'zod';

/**
 * All fields optional — this backs PATCH /me, a partial update. Field list
 * matches AlumniProfile in schema.prisma (personal/academic/professional/
 * about sections from SRS Module 2), minus id/userId/universityId/timestamps.
 */
export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(1).max(200).optional(),
  phone: z.string().trim().max(30).optional(),
  dateOfBirth: z.coerce.date().optional(),
  gender: z.string().trim().max(50).optional(),
  avatarUrl: z.string().trim().url().max(2048).optional(),

  studentId: z.string().trim().max(50).optional(),
  // `department` is deliberately NOT self-editable: it decides which admin
  // reviews/moderates you and which department community you're in.
  faculty: z.string().trim().max(120).optional(),
  graduationYear: z.coerce.number().int().min(1950).max(2100).optional(),
  // Your batch can be chosen once, while you have none; after that only your
  // department admin can move you (users.service.ts).
  batchId: z.string().uuid().optional(),
  cgpa: z.coerce.number().min(0).max(9.99).optional(),

  currentCompany: z.string().trim().max(200).optional(),
  jobTitle: z.string().trim().max(200).optional(),
  industry: z.string().trim().max(120).optional(),
  experienceYears: z.coerce.number().int().min(0).max(80).optional(),
  country: z.string().trim().max(100).optional(),
  city: z.string().trim().max(100).optional(),
  linkedinUrl: z.string().trim().url().max(2048).optional(),
  githubUrl: z.string().trim().url().max(2048).optional(),
  portfolioUrl: z.string().trim().url().max(2048).optional(),
  personalSiteUrl: z.string().trim().url().max(2048).optional(),

  careerSummary: z.string().trim().max(2000).optional(),
  bio: z.string().trim().max(1000).optional(),
  interests: z.string().trim().max(500).optional(),
  cover: z.string().trim().max(500).optional(),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
