import { prisma } from '../../platform/prisma/client.js';
import type { UpdateProfileInput } from './users.schema.js';

export function findUserWithProfile(userId: string) {
  return prisma.user.findUnique({ where: { id: userId }, include: { profile: true } });
}

export function updateProfile(userId: string, data: UpdateProfileInput) {
  return prisma.alumniProfile.update({ where: { userId }, data });
}

export function findPublicProfileByUserId(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      status: true,
      reviewedAt: true,
      profile: {
        select: {
          fullName: true,
          avatarUrl: true,
          department: true,
          graduationYear: true,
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
