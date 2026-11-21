import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { avatarFor } from '../../platform/avatar.js';
import { prisma } from '../../platform/prisma/client.js';

export const publicRouter = Router();

// Departments offered at registration. Seeded defaults are merged with
// whatever departments already exist on real profiles, so a department that
// someone registered under (or an admin set up) always stays selectable.
const BASE_DEPARTMENTS = ['Computer Science', 'Business', 'Design', 'Mechanical Eng.'];

/** Unauthenticated: powers the login/register screens (university branding, department list, social proof). */
publicRouter.get(
  '/public/meta',
  asyncHandler(async (_req, res) => {
    const university = await prisma.university.findFirst({ orderBy: { createdAt: 'asc' } });

    const [distinct, alumniCount, faces] = await Promise.all([
      prisma.alumniProfile.findMany({
        where: { user: { role: 'ALUMNI' } },
        distinct: ['department'],
        select: { department: true },
      }),
      prisma.user.count({ where: { role: 'ALUMNI', status: 'EMAIL_VERIFIED', reviewedAt: { not: null } } }),
      prisma.alumniProfile.findMany({
        where: { user: { role: 'ALUMNI', status: 'EMAIL_VERIFIED', reviewedAt: { not: null } } },
        select: { userId: true, fullName: true, avatarUrl: true },
        take: 3,
      }),
    ]);

    const departments = [...new Set([...BASE_DEPARTMENTS, ...distinct.map((d) => d.department)])].sort();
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
