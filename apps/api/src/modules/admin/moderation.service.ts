import { ForbiddenError, NotFoundError } from '../../platform/errors/AppError.js';
import { assertDepartmentInScope, getDepartmentScope } from './adminScope.js';
import * as repo from './moderation.repository.js';
import { batchLabel } from '../../platform/batchLabel.js';

// reportPost (filing a new report) lives in feed/posts.service.ts, not
// here — this module (admin) depends on feed for post/community lookups,
// so feed cannot import back from admin without a circular dependency.
// This file owns only the review side: listing and resolving reports.

function toReportView(report: Awaited<ReturnType<typeof repo.listOpenReports>>[number]) {
  return {
    id: report.id,
    reason: report.reason,
    reportedBy: report.reporter.profile?.fullName ?? 'Unknown',
    post: { id: report.post.id, text: report.post.text, department: report.post.community.department },
    /** Which feed it was posted in: the department feed, or a batch feed ("51st batch"). */
    feed: report.post.community.batch ? batchLabel(report.post.community.batch.number) : 'Department feed',
  };
}

export async function listQueue(adminUserId: string) {
  const scope = await getDepartmentScope(adminUserId);
  const reports = await repo.listOpenReports(scope.managedDepartment);
  return reports.map(toReportView);
}

async function loadAndAuthorize(adminUserId: string, reportId: string) {
  const scope = await getDepartmentScope(adminUserId);
  const report = await repo.findReportById(reportId);
  if (!report) throw new NotFoundError('Report not found');

  // A DEPT_ADMIN may act on reports in their own department's communities
  // (department feed and batch feeds) — another department's are out of scope.
  if (scope.managedDepartment !== null) {
    if (!report.post.community.department) throw new ForbiddenError();
    assertDepartmentInScope(scope, report.post.community.department);
  }

  return report;
}

export async function dismiss(adminUserId: string, reportId: string) {
  await loadAndAuthorize(adminUserId, reportId);
  await repo.dismissReport(reportId, adminUserId);
}

export async function remove(adminUserId: string, reportId: string) {
  const report = await loadAndAuthorize(adminUserId, reportId);
  await repo.removeReportedPost(reportId, report.postId, adminUserId);
}
