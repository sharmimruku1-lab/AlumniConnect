import { avatarFor } from '../../platform/avatar.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../platform/errors/AppError.js';
import { prisma } from '../../platform/prisma/client.js';
import { notify } from '../notifications/notifications.service.js';
import { emailReferralRequest } from '../email/social.js';
import * as repo from './jobs.repository.js';
import type { CreateJobPostInput, ListJobsQueryInput, UpdateJobPostInput } from './jobs.schema.js';

function toPosterView(user: { id: string; profile: { fullName: string; avatarUrl: string | null } | null }) {
  return {
    id: user.id,
    name: user.profile?.fullName ?? '',
    avatar: avatarFor(user.id, user.profile?.fullName, user.profile?.avatarUrl),
  };
}

type JobWithPoster = NonNullable<Awaited<ReturnType<typeof repo.findJobById>>>;

function toJobView(job: JobWithPoster) {
  return {
    id: job.id,
    title: job.title,
    company: job.company,
    location: job.location,
    type: job.type,
    description: job.description,
    applyUrl: job.applyUrl,
    createdAt: job.createdAt,
    postedBy: toPosterView(job.postedBy),
  };
}

export async function listJobs(input: ListJobsQueryInput) {
  const { jobs, hasMore } = await repo.listJobs({ cursor: input.cursor, limit: input.limit });
  return { data: jobs.map((j) => toJobView(j)), nextCursor: hasMore ? jobs[jobs.length - 1]!.id : null };
}

export async function getJob(id: string) {
  const job = await repo.findJobById(id);
  if (!job) throw new NotFoundError('Job post not found');
  return toJobView(job);
}

export async function createJob(postedById: string, input: CreateJobPostInput) {
  const job = await repo.createJob(postedById, input);
  return toJobView(job);
}

async function assertOwner(id: string, userId: string) {
  const job = await repo.findJobById(id);
  if (!job) throw new NotFoundError('Job post not found');
  if (job.postedById !== userId) throw new ForbiddenError();
  return job;
}

export async function updateJob(userId: string, id: string, input: UpdateJobPostInput) {
  await assertOwner(id, userId);
  const job = await repo.updateJob(id, input);
  return toJobView(job);
}

export async function deleteJob(userId: string, id: string) {
  await assertOwner(id, userId);
  await repo.deleteJob(id);
}

export async function requestReferral(userId: string, jobPostId: string, message: string) {
  const job = await repo.findJobById(jobPostId);
  if (!job) throw new NotFoundError('Job post not found');
  if (job.postedById === userId) throw new ValidationError('You cannot request a referral on your own post');

  const existing = await repo.findReferralRequest(jobPostId, userId);
  if (existing) throw new ConflictError('You already requested a referral for this job');

  const request = await repo.createReferralRequest(jobPostId, userId, message);
  await notify(job.postedById, 'REFERRAL_REQUEST', `You have a new referral request for "${job.title}"`, '/app/jobs');
  const requester = await prisma.alumniProfile.findUnique({ where: { userId }, select: { fullName: true } });
  await emailReferralRequest(job.postedById, job.title, requester?.fullName ?? 'Someone');
  return request;
}

export async function listReferralRequests(userId: string, jobPostId: string) {
  await assertOwner(jobPostId, userId);
  const requests = await repo.listReferralRequestsForJob(jobPostId);
  return requests.map((r) => ({
    id: r.id,
    message: r.message,
    status: r.status,
    createdAt: r.createdAt,
    requester: toPosterView(r.requester),
  }));
}
