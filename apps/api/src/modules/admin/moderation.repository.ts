import { prisma } from '../../platform/prisma/client.js';

// createReport lives in feed/posts.repository.ts, not here — see the
// comment on posts.service.ts's reportPost for why (avoiding a circular
// module dependency between feed and admin).

/**
 * OPEN reports in a department's communities: its department feed and its
 * batch feeds (a batch belongs to one department, so its community carries
 * the department too). Batch moderators handle their own batch's reports;
 * the department admin sees them all.
 */
export function listOpenReports(department: string | null) {
  return prisma.report.findMany({
    where: {
      status: 'OPEN',
      post: { deletedAt: null, ...(department ? { community: { department } } : {}) },
    },
    orderBy: { createdAt: 'asc' },
    include: {
      reporter: { select: { profile: { select: { fullName: true } } } },
      post: { select: { id: true, text: true, community: { select: { department: true, kind: true, batch: { select: { number: true } } } } } },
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
