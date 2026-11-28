import { prisma } from '../../platform/prisma/client.js';

export function findCommunityByKey(universityId: string, key: string) {
  return prisma.community.findUnique({ where: { universityId_key: { universityId, key } } });
}

export function createDepartmentCommunity(universityId: string, department: string) {
  return prisma.community.create({
    data: { universityId, kind: 'DEPARTMENT', key: `DEPT:${department}`, department },
  });
}

export function createBatchCommunity(universityId: string, batch: { id: string; department: string }) {
  return prisma.community.create({
    data: { universityId, kind: 'BATCH', key: `BATCH:${batch.id}`, batchId: batch.id, department: batch.department },
  });
}

export function findCommunityById(id: string) {
  return prisma.community.findUnique({ where: { id } });
}
