import { prisma } from '../../platform/prisma/client.js';

export function listPendingReview(department: string | null) {
  return prisma.user.findMany({
    where: {
      role: 'ALUMNI', // admins reviewing the queue shouldn't see other admin accounts in it
      status: 'EMAIL_VERIFIED',
      reviewedAt: null,
      ...(department ? { profile: { department } } : {}),
    },
    orderBy: { createdAt: 'asc' },
    include: { profile: { include: { batch: { select: { number: true } } } } },
  });
}

export function findUserForReview(userId: string) {
  return prisma.user.findUnique({ where: { id: userId }, include: { profile: { include: { batch: { select: { number: true } } } } } });
}

export function markReviewed(userId: string, reviewedById: string) {
  return prisma.user.update({ where: { id: userId }, data: { reviewedAt: new Date(), reviewedById } });
}

export function suspendAndMarkReviewed(userId: string, reviewedById: string) {
  return prisma.user.update({
    where: { id: userId },
    data: { status: 'SUSPENDED', reviewedAt: new Date(), reviewedById },
  });
}
