import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateBody } from '../../middleware/validateBody.js';
import {
  createJobHandler,
  deleteJobHandler,
  getJobHandler,
  listJobsHandler,
  listReferralRequestsHandler,
  requestReferralHandler,
  updateJobHandler,
} from './jobs.controller.js';
import { createJobPostSchema, createReferralRequestSchema, updateJobPostSchema } from './jobs.schema.js';

export const jobsRouter = Router();

jobsRouter.get('/jobs', requireAuth, asyncHandler(listJobsHandler));
jobsRouter.post('/jobs', requireAuth, validateBody(createJobPostSchema), asyncHandler(createJobHandler));
jobsRouter.get('/jobs/:id', requireAuth, asyncHandler(getJobHandler));
jobsRouter.patch('/jobs/:id', requireAuth, validateBody(updateJobPostSchema), asyncHandler(updateJobHandler));
jobsRouter.delete('/jobs/:id', requireAuth, asyncHandler(deleteJobHandler));
jobsRouter.post(
  '/jobs/:id/referral-request',
  requireAuth,
  validateBody(createReferralRequestSchema),
  asyncHandler(requestReferralHandler),
);
jobsRouter.get('/jobs/:id/referral-requests', requireAuth, asyncHandler(listReferralRequestsHandler));
