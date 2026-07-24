import { prisma } from '../../platform/prisma/client.js';
import type { CreateJobPostInput, UpdateJobPostInput } from './jobs.schema.js';

const POSTER_SELECT = {
  id: true,
  profile: { select: { fullName: true, avatarUrl: true } },
} as const;

export async function listJobs(params: { cursor?: string; limit: number }) {
  const jobs = await prisma.jobPost.findMany({
    orderBy: { createdAt: 'desc' },
    take: params.limit + 1,
    ...(params.cursor ? { cursor: { id: params.cursor }, skip: 1 } : {}),
    include: { postedBy: { select: POSTER_SELECT } },
  });
  const hasMore = jobs.length > params.limit;
  return { jobs: hasMore ? jobs.slice(0, params.limit) : jobs, hasMore };
}

export function findJobById(id: string) {
  return prisma.jobPost.findUnique({
    where: { id },
    include: { postedBy: { select: POSTER_SELECT } },
  });
}

export function createJob(postedById: string, input: CreateJobPostInput) {
  return prisma.jobPost.create({
    data: { ...input, postedById },
    include: { postedBy: { select: POSTER_SELECT } },
  });
}

export function updateJob(id: string, input: UpdateJobPostInput) {
  return prisma.jobPost.update({
    where: { id },
    data: input,
    include: { postedBy: { select: POSTER_SELECT } },
  });
}

export function deleteJob(id: string) {
  return prisma.jobPost.delete({ where: { id } });
}

export function findReferralRequest(jobPostId: string, requesterId: string) {
  return prisma.referralRequest.findUnique({ where: { jobPostId_requesterId: { jobPostId, requesterId } } });
}

export function createReferralRequest(jobPostId: string, requesterId: string, message: string) {
  return prisma.referralRequest.create({ data: { jobPostId, requesterId, message } });
}

export function listReferralRequestsForJob(jobPostId: string) {
  return prisma.referralRequest.findMany({
    where: { jobPostId },
    orderBy: { createdAt: 'desc' },
    include: { requester: { select: POSTER_SELECT } },
  });
}
