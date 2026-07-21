import { ForbiddenError, NotFoundError } from '../../platform/errors/AppError.js';
import * as repo from './skills.repository.js';
import type { AddSkillInput } from './skills.schema.js';

export function listCatalog() {
  return repo.listSkillCatalog();
}

export function listOwnSkills(userId: string) {
  return repo.listUserSkills(userId);
}

/**
 * Skill.name is globally unique (find-or-create), so two users adding
 * "React" share one catalog row — the per-user proficiency lives on
 * UserSkill, not Skill. Matches the frontend's existing case-insensitive
 * dedupe intent, now enforced by the DB rather than client-side.
 */
export async function addSkill(userId: string, input: AddSkillInput) {
  const skill = await repo.findOrCreateSkillByName(input.name, input.category);
  return repo.upsertUserSkill(userId, skill.id, input.proficiency);
}

async function assertOwnedUserSkill(userSkillId: string, userId: string) {
  const userSkill = await repo.findUserSkillById(userSkillId);
  if (!userSkill) throw new NotFoundError('Skill not found');
  if (userSkill.userId !== userId) throw new ForbiddenError();
  return userSkill;
}

export async function updateSkill(userId: string, userSkillId: string, proficiency: number) {
  await assertOwnedUserSkill(userSkillId, userId);
  return repo.updateUserSkillProficiency(userSkillId, proficiency);
}

export async function removeSkill(userId: string, userSkillId: string) {
  await assertOwnedUserSkill(userSkillId, userId);
  await repo.deleteUserSkill(userSkillId);
}
