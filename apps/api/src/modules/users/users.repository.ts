import { prisma } from '../../platform/prisma/client.js';
import type { UpdateProfileInput } from './users.schema.js';

export function findUserWithProfile(userId: string) {
  return prisma.user.findUnique({ where: { id: userId }, include: { profile: { include: { batch: { select: { number: true } } } } } });
}

export function updateProfile(userId: string, data: UpdateProfileInput) {
  return prisma.alumniProfile.update({ where: { userId }, data, include: { batch: { select: { number: true } } } });
}

/** Labels of the batches someone moderates, for the "Moderator" badge on their profile. */
export async function moderatedBatchNumbers(userId: string) {
  const rows = await prisma.batchModerator.findMany({
    where: { userId, batch: { archivedAt: null } },
    select: { batch: { select: { number: true } } },
    orderBy: { batch: { number: 'desc' } },
  });
  return rows.map((r) => r.batch.number);
}

export function findPublicProfileByUserId(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      role: true,
      status: true,
      reviewedAt: true,
      profile: {
        select: {
          phone: true,
          studentId: true,
          fullName: true,
          avatarUrl: true,
          department: true,
          graduationYear: true,
          batch: { select: { number: true } },
          jobTitle: true,
          currentCompany: true,
          city: true,
          country: true,
          bio: true,
          linkedinUrl: true,
          githubUrl: true,
          portfolioUrl: true,
          personalSiteUrl: true,
          cover: true,
        },
      },
    },
  });
}

export function listCareerEntries(userId: string) {
  return prisma.careerEntry.findMany({ where: { userId }, orderBy: { startDate: 'desc' } });
}

export function listUserSkills(userId: string) {
  return prisma.userSkill.findMany({
    where: { userId },
    include: { skill: true },
    orderBy: { proficiency: 'desc' },
  });
}

/** Public counters shown on a profile: accepted connections and (non-removed) posts. */
export async function profileStats(userId: string) {
  const [connections, posts] = await Promise.all([
    prisma.connection.count({ where: { status: 'ACCEPTED', OR: [{ requesterId: userId }, { addresseeId: userId }] } }),
    prisma.post.count({ where: { authorId: userId, deletedAt: null } }),
  ]);
  return { connections, posts };
}
