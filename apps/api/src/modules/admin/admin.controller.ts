import type { Request, Response } from 'express';
import { ValidationError } from '../../platform/errors/AppError.js';
import * as statsService from './stats.service.js';
import * as verificationService from './verification.service.js';
import * as departmentsService from './departments.service.js';
import * as usersService from './users.service.js';
import * as adminsService from './admins.service.js';
import { z } from 'zod';
import * as moderationService from './moderation.service.js';
import * as contentService from './content.service.js';

function requireParam(req: Request, name: string): string {
  const value = req.params[name];
  if (!value) throw new ValidationError(`${name} param is required`);
  return value;
}

export async function getStatsHandler(req: Request, res: Response) {
  const stats = await statsService.getStats(req.user!.sub);
  res.status(200).json({ data: stats });
}

export async function listVerificationQueueHandler(req: Request, res: Response) {
  const queue = await verificationService.listQueue(req.user!.sub);
  res.status(200).json({ data: queue });
}

export async function approveVerificationHandler(req: Request, res: Response) {
  const userId = requireParam(req, 'userId');
  await verificationService.approve(req.user!.sub, userId);
  res.status(204).send();
}

export async function rejectVerificationHandler(req: Request, res: Response) {
  const userId = requireParam(req, 'userId');
  await verificationService.reject(req.user!.sub, userId);
  res.status(204).send();
}

export async function listModerationQueueHandler(req: Request, res: Response) {
  const queue = await moderationService.listQueue(req.user!.sub);
  res.status(200).json({ data: queue });
}

export async function dismissReportHandler(req: Request, res: Response) {
  const reportId = requireParam(req, 'reportId');
  await moderationService.dismiss(req.user!.sub, reportId);
  res.status(204).send();
}

export async function removeReportedPostHandler(req: Request, res: Response) {
  const reportId = requireParam(req, 'reportId');
  await moderationService.remove(req.user!.sub, reportId);
  res.status(204).send();
}

const createAdminSchema = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().toLowerCase().email(),
  // Optional: leave empty to add the admin to the pool and assign a department later.
  department: z.preprocess((v) => (v === '' || v === null ? undefined : v), z.string().trim().min(1).max(120).optional()),
});
const updateAdminSchema = z.object({
  department: z.string().trim().min(1).max(120).optional(),
  status: z.enum(['EMAIL_VERIFIED', 'SUSPENDED']).optional(),
});

export async function listAdminsHandler(req: Request, res: Response) {
  res.status(200).json({ data: await adminsService.listAdmins(req.user!.universityId) });
}

export async function createAdminHandler(req: Request, res: Response) {
  const input = createAdminSchema.parse(req.body);
  res.status(201).json({ data: await adminsService.createDepartmentAdmin(req.user!, input) });
}

export async function updateAdminHandler(req: Request, res: Response) {
  const input = updateAdminSchema.parse(req.body);
  res.status(200).json({ data: await adminsService.updateDepartmentAdmin(req.user!.sub, requireParam(req, 'adminId'), input) });
}

export async function resetAdminPasswordHandler(req: Request, res: Response) {
  res.status(200).json({ data: await adminsService.resetDepartmentAdminPassword(req.user!.sub, requireParam(req, 'adminId')) });
}

const listUsersSchema = z.object({
  q: z.string().trim().max(100).optional(),
  state: z.enum(['active', 'pending', 'suspended', 'unverified']).optional(),
  department: z.string().trim().max(120).optional(),
  batch: z.union([z.literal('none'), z.string().uuid()]).optional(),
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
const suspendSchema = z.object({ reason: z.string().trim().min(3, 'Please give a reason').max(500) });
const reactivateSchema = z.object({ note: z.string().trim().max(500).optional() });

export async function listUsersHandler(req: Request, res: Response) {
  const result = await usersService.listUsers(req.user!, listUsersSchema.parse(req.query));
  res.status(200).json({ data: result.data, pageInfo: { nextCursor: result.nextCursor, hasMore: !!result.nextCursor } });
}

export async function getUserHandler(req: Request, res: Response) {
  res.status(200).json({ data: await usersService.getUserDetail(req.user!.sub, requireParam(req, 'userId')) });
}

export async function suspendUserHandler(req: Request, res: Response) {
  const { reason } = suspendSchema.parse(req.body);
  await usersService.suspendUser(req.user!.sub, requireParam(req, 'userId'), reason);
  res.status(204).send();
}

export async function reactivateUserHandler(req: Request, res: Response) {
  const { note } = reactivateSchema.parse(req.body ?? {});
  await usersService.reactivateUser(req.user!.sub, requireParam(req, 'userId'), note);
  res.status(204).send();
}

const deptNameSchema = z.object({ name: z.string().trim().min(2).max(120) });
const createDeptSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    /** Assign an existing department admin (the usual way). */
    adminId: z.string().uuid().optional(),
    /** …or invite a brand-new one. */
    admin: z.object({ name: z.string().trim().min(1).max(200), email: z.string().trim().toLowerCase().email() }).optional(),
  })
  .refine((v) => !!v.adminId !== !!v.admin, { message: 'Choose an admin for the department', path: ['adminId'] });

export async function listDepartmentsHandler(req: Request, res: Response) {
  res.status(200).json({ data: await departmentsService.listDepartments(req.user!.universityId) });
}
export async function createDepartmentHandler(req: Request, res: Response) {
  const input = createDeptSchema.parse(req.body);
  res.status(201).json({ data: await departmentsService.createDepartment(req.user!, input) });
}
export async function renameDepartmentHandler(req: Request, res: Response) {
  const { name } = deptNameSchema.parse(req.body);
  res.status(200).json({ data: await departmentsService.renameDepartment(req.user!, requireParam(req, 'departmentId'), name) });
}
export async function deleteDepartmentHandler(req: Request, res: Response) {
  await departmentsService.deleteDepartment(req.user!, requireParam(req, 'departmentId'));
  res.status(204).send();
}
export async function auditLogHandler(req: Request, res: Response) {
  res.status(200).json({ data: await departmentsService.listAuditLog(req.user!.universityId, 100) });
}

const contentPageSchema = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
const pageOf = (r: { data: unknown[]; nextCursor: string | null }) => ({ data: r.data, pageInfo: { nextCursor: r.nextCursor, hasMore: !!r.nextCursor } });

export async function contentPostsHandler(req: Request, res: Response) {
  res.status(200).json(pageOf(await contentService.listPosts(req.user!.sub, contentPageSchema.parse(req.query))));
}
export async function contentJobsHandler(req: Request, res: Response) {
  res.status(200).json(pageOf(await contentService.listJobs(req.user!.sub, contentPageSchema.parse(req.query))));
}
export async function contentEventsHandler(req: Request, res: Response) {
  res.status(200).json(pageOf(await contentService.listEvents(req.user!.sub, contentPageSchema.parse(req.query))));
}
export async function userActivityHandler(req: Request, res: Response) {
  res.status(200).json({ data: await contentService.getUserActivity(req.user!.sub, requireParam(req, 'userId')) });
}
