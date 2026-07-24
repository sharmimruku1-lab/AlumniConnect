import { prisma } from '../../platform/prisma/client.js';

// createReport lives in feed/posts.repository.ts, not here — see the
// comment on posts.service.ts's reportPost for why (avoiding a circular
// module dependency between feed and admin).

/**
 * Only OPEN reports on DEPARTMENT-kind communities can be meaningfully
 * department-scoped — a BATCH community has no single department, so those
 * reports are visible to SUPER_ADMIN only (department is null there).
 */
export function listOpenReports(department: string | null) {
  return prisma.report.findMany({
    where: {
      status: 'OPEN',
      post: department
        ? { community: { kind: 'DEPARTMENT', department } }
        : {},
    },
    orderBy: { createdAt: 'asc' },
    include: {
      reporter: { select: { profile: { select: { fullName: true } } } },
      post: { select: { id: true, text: true, community: { select: { department: true, kind: true } } } },
    },
  });
}

export function findReportById(id: string) {
  return prisma.report.findUnique({
    where: { id },
    include: { post: { select: { id: true, community: { select: { department: true, kind: true } } } } },
  });
}

export function dismissReport(id: string, resolvedById: string) {
  return prisma.report.update({
    where: { id },
    data: { status: 'DISMISSED', resolvedById, resolvedAt: new Date() },
  });
}

export async function removeReportedPost(reportId: string, postId: string, resolvedById: string) {
  await prisma.$transaction([
    prisma.report.update({
      where: { id: reportId },
      data: { status: 'REMOVED', resolvedById, resolvedAt: new Date() },
    }),
    prisma.post.update({ where: { id: postId }, data: { deletedAt: new Date() } }),
  ]);
}
