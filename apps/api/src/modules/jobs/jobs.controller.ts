import type { Request, Response } from 'express';
import { ValidationError } from '../../platform/errors/AppError.js';
import * as jobsService from './jobs.service.js';
import type {
  CreateJobPostInput,
  CreateReferralRequestInput,
  ListJobsQueryInput,
  UpdateJobPostInput,
} from './jobs.schema.js';
import { listJobsQuerySchema } from './jobs.schema.js';

function requireParam(req: Request, name: string): string {
  const value = req.params[name];
  if (!value) throw new ValidationError(`${name} param is required`);
  return value;
}

export async function listJobsHandler(req: Request, res: Response) {
  const query = listJobsQuerySchema.parse(req.query) as ListJobsQueryInput;
  const result = await jobsService.listJobs(query);
  res.status(200).json({ data: result.data, pageInfo: { nextCursor: result.nextCursor, hasMore: !!result.nextCursor } });
}

export async function getJobHandler(req: Request, res: Response) {
  const id = requireParam(req, 'id');
  const job = await jobsService.getJob(id);
  res.status(200).json({ data: job });
}

export async function createJobHandler(req: Request, res: Response) {
  const job = await jobsService.createJob(req.user!.sub, req.body as CreateJobPostInput);
  res.status(201).json({ data: job });
}

export async function updateJobHandler(req: Request, res: Response) {
  const id = requireParam(req, 'id');
  const job = await jobsService.updateJob(req.user!.sub, id, req.body as UpdateJobPostInput);
  res.status(200).json({ data: job });
}

export async function deleteJobHandler(req: Request, res: Response) {
  const id = requireParam(req, 'id');
  await jobsService.deleteJob(req.user!.sub, id);
  res.status(204).send();
}

export async function requestReferralHandler(req: Request, res: Response) {
  const id = requireParam(req, 'id');
  const { message } = req.body as CreateReferralRequestInput;
  const request = await jobsService.requestReferral(req.user!.sub, id, message);
  res.status(201).json({ data: request });
}

export async function listReferralRequestsHandler(req: Request, res: Response) {
  const id = requireParam(req, 'id');
  const requests = await jobsService.listReferralRequests(req.user!.sub, id);
  res.status(200).json({ data: requests });
}
