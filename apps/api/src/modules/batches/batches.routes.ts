import { Router, type Request } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { ValidationError } from '../../platform/errors/AppError.js';
import * as batches from './batches.service.js';
import * as moderator from './moderator.service.js';

export const batchesRouter = Router();

function param(req: Request, name: string): string {
  const value = req.params[name];
  if (!value) throw new ValidationError(`${name} param is required`);
  return value;
}

const batchNumber = z.coerce.number().int().min(1, 'Batch number must be 1 or more').max(999);
const gradYear = z.preprocess((v) => (v === '' ? null : v), z.coerce.number().int().min(1950).max(2100).nullable());

// --- Department admin: batches, moderators, placing members ---------------------

const deptAdmin = [requireAuth, requireRole('DEPT_ADMIN')];

batchesRouter.get('/admin/batches', ...deptAdmin, asyncHandler(async (req, res) => {
  res.json({ data: await batches.listBatches(req.user!.sub) });
}));

batchesRouter.post('/admin/batches', ...deptAdmin, asyncHandler(async (req, res) => {
  const input = z.object({ number: batchNumber, graduationYear: gradYear.optional() }).parse(req.body);
  res.status(201).json({ data: await batches.createBatch(req.user!, input) });
}));

batchesRouter.patch('/admin/batches/:batchId', ...deptAdmin, asyncHandler(async (req, res) => {
  const input = z.object({ number: batchNumber.optional(), graduationYear: gradYear.optional(), archived: z.boolean().optional() }).parse(req.body);
  res.json({ data: await batches.updateBatch(req.user!.sub, param(req, 'batchId'), input) });
}));

batchesRouter.delete('/admin/batches/:batchId', ...deptAdmin, asyncHandler(async (req, res) => {
  await batches.deleteBatch(req.user!.sub, param(req, 'batchId'));
  res.status(204).send();
}));

batchesRouter.get('/admin/batches/:batchId/candidates', ...deptAdmin, asyncHandler(async (req, res) => {
  const { q } = z.object({ q: z.string().trim().max(100).optional() }).parse(req.query);
  res.json({ data: await batches.listModeratorCandidates(req.user!.sub, param(req, 'batchId'), q) });
}));

batchesRouter.post('/admin/batches/:batchId/moderators', ...deptAdmin, asyncHandler(async (req, res) => {
  const { userId } = z.object({ userId: z.string().uuid('Choose a member') }).parse(req.body);
  await batches.addModerator(req.user!.sub, param(req, 'batchId'), userId);
  res.status(204).send();
}));

batchesRouter.delete('/admin/batches/:batchId/moderators/:userId', ...deptAdmin, asyncHandler(async (req, res) => {
  await batches.removeModerator(req.user!.sub, param(req, 'batchId'), param(req, 'userId'));
  res.status(204).send();
}));

batchesRouter.get('/admin/batch-activity', ...deptAdmin, asyncHandler(async (req, res) => {
  res.json({ data: await batches.listBatchActivity(req.user!.sub) });
}));

batchesRouter.put('/admin/users/:userId/batch', ...deptAdmin, asyncHandler(async (req, res) => {
  const { batchId } = z.object({ batchId: z.string().uuid().nullable() }).parse(req.body);
  await batches.setMemberBatch(req.user!.sub, param(req, 'userId'), batchId);
  res.status(204).send();
}));

// --- Batch moderators (members with moderator rights) -----------------------------

batchesRouter.get('/moderation/me', requireAuth, asyncHandler(async (req, res) => {
  res.json({ data: await moderator.myModeration(req.user!.sub) });
}));

batchesRouter.get('/moderation/approvals', requireAuth, asyncHandler(async (req, res) => {
  res.json({ data: await moderator.listApprovals(req.user!.sub) });
}));

batchesRouter.post('/moderation/approvals/:userId/approve', requireAuth, asyncHandler(async (req, res) => {
  await moderator.approve(req.user!.sub, param(req, 'userId'));
  res.status(204).send();
}));

batchesRouter.post('/moderation/approvals/:userId/flag', requireAuth, asyncHandler(async (req, res) => {
  const { note } = z.object({ note: z.string().trim().min(3, 'Tell your admin what is wrong').max(500) }).parse(req.body);
  await moderator.flag(req.user!.sub, param(req, 'userId'), note);
  res.status(204).send();
}));

batchesRouter.get('/moderation/reports', requireAuth, asyncHandler(async (req, res) => {
  res.json({ data: await moderator.listReports(req.user!.sub) });
}));

batchesRouter.post('/moderation/reports/:reportId/dismiss', requireAuth, asyncHandler(async (req, res) => {
  await moderator.dismissReport(req.user!.sub, param(req, 'reportId'));
  res.status(204).send();
}));

batchesRouter.post('/moderation/reports/:reportId/remove', requireAuth, asyncHandler(async (req, res) => {
  await moderator.removeReportedPost(req.user!.sub, param(req, 'reportId'));
  res.status(204).send();
}));

batchesRouter.post('/moderation/posts/:postId/remove', requireAuth, asyncHandler(async (req, res) => {
  const { reason } = z.object({ reason: z.string().trim().max(500).optional() }).parse(req.body ?? {});
  await moderator.removePost(req.user!.sub, param(req, 'postId'), reason);
  res.status(204).send();
}));

batchesRouter.post('/moderation/posts/:postId/pin', requireAuth, asyncHandler(async (req, res) => {
  await moderator.pinPost(req.user!.sub, param(req, 'postId'));
  res.status(204).send();
}));

batchesRouter.delete('/moderation/posts/:postId/pin', requireAuth, asyncHandler(async (req, res) => {
  await moderator.unpinPost(req.user!.sub, param(req, 'postId'));
  res.status(204).send();
}));

batchesRouter.post('/moderation/comments/:commentId/remove', requireAuth, asyncHandler(async (req, res) => {
  await moderator.removeComment(req.user!.sub, param(req, 'commentId'));
  res.status(204).send();
}));

batchesRouter.get('/moderation/batches/:batchId/members', requireAuth, asyncHandler(async (req, res) => {
  res.json({ data: await moderator.listMembers(req.user!.sub, param(req, 'batchId')) });
}));
