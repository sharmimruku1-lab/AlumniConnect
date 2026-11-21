import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { requireRole } from '../../middleware/requireRole.js';
import {
  approveVerificationHandler,
  dismissReportHandler,
  getStatsHandler,
  listModerationQueueHandler,
  listVerificationQueueHandler,
  rejectVerificationHandler,
  removeReportedPostHandler,
  listAdminsHandler,
  createAdminHandler,
  updateAdminHandler,
  resetAdminPasswordHandler,
  listUsersHandler,
  getUserHandler,
  suspendUserHandler,
  reactivateUserHandler,
  listDepartmentsHandler,
  createDepartmentHandler,
  renameDepartmentHandler,
  deleteDepartmentHandler,
  auditLogHandler,
} from './admin.controller.js';

export const adminRouter = Router();

// Every route here requires SUPER_ADMIN or DEPT_ADMIN — department-level
// scoping within that is enforced per-action in the service layer
// (adminScope.ts), not here, since it depends on which resource is being
// acted on, not just the route.
adminRouter.use('/admin', requireAuth, requireRole('SUPER_ADMIN', 'DEPT_ADMIN'));

adminRouter.get('/admin/stats', asyncHandler(getStatsHandler));

adminRouter.get('/admin/verification-queue', asyncHandler(listVerificationQueueHandler));
adminRouter.post('/admin/verification-queue/:userId/approve', asyncHandler(approveVerificationHandler));
adminRouter.post('/admin/verification-queue/:userId/reject', asyncHandler(rejectVerificationHandler));

adminRouter.get('/admin/moderation-queue', asyncHandler(listModerationQueueHandler));
adminRouter.post('/admin/moderation-queue/:reportId/dismiss', asyncHandler(dismissReportHandler));
adminRouter.post('/admin/moderation-queue/:reportId/remove', asyncHandler(removeReportedPostHandler));

// Admin-account management — super admin only (a department admin must never
// be able to mint or alter admins).
const superOnly = requireRole('SUPER_ADMIN');
adminRouter.get('/admin/admins', superOnly, asyncHandler(listAdminsHandler));
adminRouter.post('/admin/admins', superOnly, asyncHandler(createAdminHandler));
adminRouter.patch('/admin/admins/:adminId', superOnly, asyncHandler(updateAdminHandler));
adminRouter.post('/admin/admins/:adminId/reset-password', superOnly, asyncHandler(resetAdminPasswordHandler));

// User management — department-scoped in the service layer (users.service.ts).
adminRouter.get('/admin/users', asyncHandler(listUsersHandler));
adminRouter.get('/admin/users/:userId', asyncHandler(getUserHandler));
adminRouter.post('/admin/users/:userId/suspend', asyncHandler(suspendUserHandler));
adminRouter.post('/admin/users/:userId/reactivate', asyncHandler(reactivateUserHandler));

// Department management + global activity log — super admin only.
adminRouter.get('/admin/departments', superOnly, asyncHandler(listDepartmentsHandler));
adminRouter.post('/admin/departments', superOnly, asyncHandler(createDepartmentHandler));
adminRouter.patch('/admin/departments/:departmentId', superOnly, asyncHandler(renameDepartmentHandler));
adminRouter.delete('/admin/departments/:departmentId', superOnly, asyncHandler(deleteDepartmentHandler));
adminRouter.get('/admin/audit-log', superOnly, asyncHandler(auditLogHandler));
