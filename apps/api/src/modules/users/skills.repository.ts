import { prisma } from '../../platform/prisma/client.js';

export function listSkillCatalog() {
  return prisma.skill.findMany({ orderBy: { name: 'asc' } });
}

export function listUserSkills(userId: string) {
  return prisma.userSkill.findMany({ where: { userId }, include: { skill: true } });
}

export function findOrCreateSkillByName(name: string, category: string) {
  return prisma.skill.upsert({
    where: { name },
    update: {},
    create: { name, category },
  });
}

export function upsertUserSkill(userId: string, skillId: string, proficiency: number) {
  return prisma.userSkill.upsert({
    where: { userId_skillId: { userId, skillId } },
    update: { proficiency },
    create: { userId, skillId, proficiency },
  });
}

export function findUserSkillById(id: string) {
  return prisma.userSkill.findUnique({ where: { id }, include: { skill: true } });
}

export function updateUserSkillProficiency(id: string, proficiency: number) {
  return prisma.userSkill.update({ where: { id }, data: { proficiency } });
}

export function deleteUserSkill(id: string) {
  return prisma.userSkill.delete({ where: { id } });
}
