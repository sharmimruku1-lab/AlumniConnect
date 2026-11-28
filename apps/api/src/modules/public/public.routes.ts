import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { avatarFor } from '../../platform/avatar.js';
import { prisma } from '../../platform/prisma/client.js';
import { z } from 'zod';
import { listActiveBatches } from '../batches/batches.service.js';

export const publicRouter = Router();


/** Unauthenticated: a department's active batches, for the register screen and filters. Numbers only. */
publicRouter.get(
  '/public/batches',
  asyncHandler(async (req, res) => {
    const { department } = z.object({ department: z.string().trim().min(1).max(120) }).parse(req.query);
    const university = await prisma.university.findFirst({ orderBy: { createdAt: 'asc' } });
    res.status(200).json({ data: university ? await listActiveBatches(university.id, department) : [] });
  }),
);

/** Unauthenticated: powers the login/register screens (university branding, department list, social proof). */
publicRouter.get(
  '/public/meta',
  asyncHandler(async (_req, res) => {
    const university = await prisma.university.findFirst({ orderBy: { createdAt: 'asc' } });

    const [departmentRows, alumniCount, faces] = await Promise.all([
      prisma.department.findMany({ where: { universityId: university?.id ?? '' }, orderBy: { name: 'asc' }, select: { name: true } }),
      prisma.user.count({ where: { role: 'ALUMNI', status: 'EMAIL_VERIFIED', reviewedAt: { not: null } } }),
      prisma.alumniProfile.findMany({
        where: { user: { role: 'ALUMNI', status: 'EMAIL_VERIFIED', reviewedAt: { not: null } } },
        select: { userId: true, fullName: true, avatarUrl: true },
        take: 3,
      }),
    ]);

    const departments = departmentRows.map((d) => d.name);
    const thisYear = new Date().getFullYear();
    const gradYears = Array.from({ length: 41 }, (_, i) => String(thisYear + 4 - i)); // current students through 36 yrs back

    res.status(200).json({
      data: {
        universityName: university?.name ?? 'AlumniConnect',
        emailDomain: university?.emailDomain ?? '',
        departments,
        gradYears,
        alumniCount,
        faces: faces.map((f) => avatarFor(f.userId, f.fullName, f.avatarUrl)),
      },
    });
  }),
);
