import { prisma } from '../../platform/prisma/client.js';
import { ForbiddenError, NotFoundError } from '../../platform/errors/AppError.js';
import * as repo from './communities.repository.js';

async function getOrCreateDepartmentCommunity(universityId: string, department: string) {
  const key = `DEPT:${department}`;
  const existing = await repo.findCommunityByKey(universityId, key);
  if (existing) return existing;
  try {
    return await repo.createDepartmentCommunity(universityId, department);
  } catch {
    // Race: another request created it between our find and create — refetch.
    const raced = await repo.findCommunityByKey(universityId, key);
    if (!raced) throw new Error('Failed to get or create department community');
    return raced;
  }
}

async function getOrCreateBatchCommunity(universityId: string, graduationYear: number) {
  const key = `BATCH:${graduationYear}`;
  const existing = await repo.findCommunityByKey(universityId, key);
  if (existing) return existing;
  try {
    return await repo.createBatchCommunity(universityId, graduationYear);
  } catch {
    const raced = await repo.findCommunityByKey(universityId, key);
    if (!raced) throw new Error('Failed to get or create batch community');
    return raced;
  }
}

/** Returns (lazily creating if needed) the caller's own department and batch communities. */
export async function getMyCommunities(userId: string) {
  const profile = await prisma.alumniProfile.findUnique({ where: { userId } });
  if (!profile) throw new NotFoundError('Profile not found');

  const [department, batch] = await Promise.all([
    getOrCreateDepartmentCommunity(profile.universityId, profile.department),
    getOrCreateBatchCommunity(profile.universityId, profile.graduationYear),
  ]);

  return {
    department: { id: department.id, department: department.department! },
    batch: { id: batch.id, graduationYear: batch.graduationYear! },
  };
}

/**
 * Membership is implicit (architecture note in schema.prisma's Community
 * model): you belong to the DEPARTMENT community matching your own
 * profile.department, and the BATCH community matching your own
 * profile.graduationYear. This is what makes a batch community "private" —
 * the non-negotiable security test (architecture §17, #4) for this pass.
 */
export async function assertMembership(userId: string, communityId: string) {
  const [profile, community] = await Promise.all([
    prisma.alumniProfile.findUnique({ where: { userId } }),
    repo.findCommunityById(communityId),
  ]);
  if (!profile) throw new NotFoundError('Profile not found');
  if (!community) throw new NotFoundError('Community not found');

  const isMember =
    community.kind === 'DEPARTMENT'
      ? community.department === profile.department
      : community.graduationYear === profile.graduationYear;

  if (!isMember) throw new ForbiddenError('You are not a member of this community');
  return community;
}
