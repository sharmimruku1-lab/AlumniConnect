import { ForbiddenError, NotFoundError } from '../../platform/errors/AppError.js';
import * as repo from './career.repository.js';
import type { CreateCareerEntryInput, UpdateCareerEntryInput } from './career.schema.js';

export function listOwnCareerEntries(userId: string) {
  return repo.listCareerEntries(userId);
}

export function addCareerEntry(userId: string, input: CreateCareerEntryInput) {
  return repo.createCareerEntry(userId, input);
}

/**
 * Loads the entry and checks ownership before mutating — this is the
 * non-negotiable "a user cannot edit another user's career entry" check.
 * There IS an :id here (unlike /me), so this check can't be skipped by
 * construction the way it can on /me — it has to actually happen.
 */
async function assertOwnedEntry(entryId: string, userId: string) {
  const entry = await repo.findCareerEntryById(entryId);
  if (!entry) throw new NotFoundError('Career entry not found');
  if (entry.userId !== userId) throw new ForbiddenError();
  return entry;
}

export async function updateCareerEntry(userId: string, entryId: string, input: UpdateCareerEntryInput) {
  await assertOwnedEntry(entryId, userId);
  return repo.updateCareerEntry(entryId, input);
}

export async function deleteCareerEntry(userId: string, entryId: string) {
  await assertOwnedEntry(entryId, userId);
  await repo.deleteCareerEntry(entryId);
}
