import { prisma } from '../../platform/prisma/client.js';
import type { CreateCareerEntryInput, UpdateCareerEntryInput } from './career.schema.js';

export function listCareerEntries(userId: string) {
  return prisma.careerEntry.findMany({ where: { userId }, orderBy: { startDate: 'desc' } });
}

export function createCareerEntry(userId: string, data: CreateCareerEntryInput) {
  return prisma.careerEntry.create({ data: { ...data, userId } });
}

export function findCareerEntryById(id: string) {
  return prisma.careerEntry.findUnique({ where: { id } });
}

export function updateCareerEntry(id: string, data: UpdateCareerEntryInput) {
  return prisma.careerEntry.update({ where: { id }, data });
}

export function deleteCareerEntry(id: string) {
  return prisma.careerEntry.delete({ where: { id } });
}
