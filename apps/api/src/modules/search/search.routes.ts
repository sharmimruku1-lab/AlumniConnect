import { avatarFor } from '../../platform/avatar.js';
import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { prisma } from '../../platform/prisma/client.js';
import { batchLabel } from '../../platform/batchLabel.js';

export const searchRouter = Router();

const querySchema = z.object({
  q: z.string().trim().max(100).optional(),
  department: z.string().trim().max(120).optional(),
  gradYear: z.coerce.number().int().optional(),
  batchId: z.string().uuid().optional(),
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

/**
 * M10 Search — case-insensitive substring match across name, company, title,
 * department, location, and skills, with department/batch filters. Plain
 * ILIKE rather than tsvector: at this scale it is exact-substring friendly
 * ("goo" finds Google), which full-text stemming would not be.
 */
searchRouter.get(
  '/search/alumni',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { q, department, gradYear, batchId, cursor, limit } = querySchema.parse(req.query);
    const me = req.user!;
    const contains = (v: string) => ({ contains: v, mode: 'insensitive' as const });

    const facets = {
      ...(department ? { department } : {}),
      ...(gradYear ? { graduationYear: gradYear } : {}),
      ...(batchId ? { batchId } : {}),
    };
    const profileFilter = {
      ...facets,
      ...(q
        ? {
            OR: [
              { fullName: contains(q) },
              { currentCompany: contains(q) },
              { jobTitle: contains(q) },
              { department: contains(q) },
              { city: contains(q) },
              { country: contains(q) },
            ],
          }
        : {}),
    };

    const users = await prisma.user.findMany({
      where: {
        universityId: me.universityId,
        role: 'ALUMNI',
        status: 'EMAIL_VERIFIED',
        reviewedAt: { not: null },
        id: { not: me.sub },
        OR: q
          ? [{ profile: { is: profileFilter } }, { userSkills: { some: { skill: { name: contains(q) } } }, profile: { is: facets } }]
          : undefined,
        ...(q ? {} : { profile: { is: profileFilter } }),
      },
      select: {
        id: true,
        profile: {
          select: { fullName: true, avatarUrl: true, department: true, graduationYear: true, jobTitle: true, currentCompany: true, batch: { select: { number: true } } },
        },
      },
      orderBy: [{ profile: { fullName: 'asc' } }, { id: 'asc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    const hasMore = users.length > limit;
    const page = hasMore ? users.slice(0, limit) : users;

    const connections = await prisma.connection.findMany({
      where: {
        OR: [
          { requesterId: me.sub, addresseeId: { in: page.map((u) => u.id) } },
          { addresseeId: me.sub, requesterId: { in: page.map((u) => u.id) } },
        ],
      },
      select: { requesterId: true, addresseeId: true, status: true },
    });
    const statusByUser = new Map<string, string>();
    for (const c of connections) {
      const other = c.requesterId === me.sub ? c.addresseeId : c.requesterId;
      if (c.status === 'ACCEPTED') statusByUser.set(other, 'connected');
      else if (c.status === 'PENDING') statusByUser.set(other, c.requesterId === me.sub ? 'requested' : 'incoming');
    }

    res.status(200).json({
      data: page.map((u) => ({
        id: u.id,
        name: u.profile?.fullName ?? '',
        title: u.profile?.jobTitle
          ? `${u.profile.jobTitle}${u.profile.currentCompany ? ` @ ${u.profile.currentCompany}` : ''}`
          : (u.profile?.currentCompany ?? ''),
        department: u.profile?.department ?? '',
        gradYear: u.profile ? String(u.profile.graduationYear) : '',
        batch: u.profile?.batch ? batchLabel(u.profile.batch.number) : null,
        avatar: avatarFor(u.id, u.profile?.fullName, u.profile?.avatarUrl),
        status: statusByUser.get(u.id) ?? 'none',
      })),
      pageInfo: { nextCursor: hasMore ? page[page.length - 1]!.id : null, hasMore },
    });
  }),
);
