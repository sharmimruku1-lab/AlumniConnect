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
  contentPostsHandler,
  contentJobsHandler,
  contentEventsHandler,
  userActivityHandler,
} from './admin.controller.js';

export const adminRouter = Router();

// Every route here requires SUPER_ADMIN or DEPT_ADMIN — department-level
// scoping within that is enforced per-action in the service layer
// (adminScope.ts), not here, since it depends on which resource is being
// acted on, not just the route.
adminRouter.use('/admin', requireAuth, requireRole('SUPER_ADMIN', 'DEPT_ADMIN'));

// All user-related work (approvals, the user list, suspensions, moderation) is
// for department admins only; the super admin runs departments and admins.
const deptOnly = requireRole('DEPT_ADMIN');

adminRouter.get('/admin/stats', asyncHandler(getStatsHandler));

adminRouter.get('/admin/verification-queue', deptOnly, asyncHandler(listVerificationQueueHandler));
adminRouter.post('/admin/verification-queue/:userId/approve', deptOnly, asyncHandler(approveVerificationHandler));
adminRouter.post('/admin/verification-queue/:userId/reject', deptOnly, asyncHandler(rejectVerificationHandler));

adminRouter.get('/admin/moderation-queue', deptOnly, asyncHandler(listModerationQueueHandler));
adminRouter.post('/admin/moderation-queue/:reportId/dismiss', deptOnly, asyncHandler(dismissReportHandler));
adminRouter.post('/admin/moderation-queue/:reportId/remove', deptOnly, asyncHandler(removeReportedPostHandler));

// Read-only view of what the department's students post and do (their feed posts, jobs, events).
adminRouter.get('/admin/content/posts', deptOnly, asyncHandler(contentPostsHandler));
adminRouter.get('/admin/content/jobs', deptOnly, asyncHandler(contentJobsHandler));
adminRouter.get('/admin/content/events', deptOnly, asyncHandler(contentEventsHandler));

// Admin-account management — super admin only (a department admin must never
// be able to mint or alter admins).
const superOnly = requireRole('SUPER_ADMIN');
adminRouter.get('/admin/admins', superOnly, asyncHandler(listAdminsHandler));
adminRouter.post('/admin/admins', superOnly, asyncHandler(createAdminHandler));
adminRouter.patch('/admin/admins/:adminId', superOnly, asyncHandler(updateAdminHandler));
adminRouter.post('/admin/admins/:adminId/reset-password', superOnly, asyncHandler(resetAdminPasswordHandler));

// User management — department-scoped in the service layer (users.service.ts).
adminRouter.get('/admin/users', deptOnly, asyncHandler(listUsersHandler));
adminRouter.get('/admin/users/:userId', deptOnly, asyncHandler(getUserHandler));
adminRouter.get('/admin/users/:userId/activity', deptOnly, asyncHandler(userActivityHandler));
adminRouter.post('/admin/users/:userId/suspend', deptOnly, asyncHandler(suspendUserHandler));
adminRouter.post('/admin/users/:userId/reactivate', deptOnly, asyncHandler(reactivateUserHandler));

// Department management + global activity log — super admin only.
adminRouter.get('/admin/departments', superOnly, asyncHandler(listDepartmentsHandler));
adminRouter.post('/admin/departments', superOnly, asyncHandler(createDepartmentHandler));
adminRouter.patch('/admin/departments/:departmentId', superOnly, asyncHandler(renameDepartmentHandler));
adminRouter.delete('/admin/departments/:departmentId', superOnly, asyncHandler(deleteDepartmentHandler));
adminRouter.get('/admin/audit-log', superOnly, asyncHandler(auditLogHandler));
