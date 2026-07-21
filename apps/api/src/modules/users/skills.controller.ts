import type { Request, Response } from 'express';
import { ValidationError } from '../../platform/errors/AppError.js';
import * as skillsService from './skills.service.js';
import type { AddSkillInput, UpdateSkillInput } from './skills.schema.js';

export async function listCatalogHandler(_req: Request, res: Response) {
  const catalog = await skillsService.listCatalog();
  res.status(200).json({ data: catalog });
}

export async function listOwnSkillsHandler(req: Request, res: Response) {
  const skills = await skillsService.listOwnSkills(req.user!.sub);
  res.status(200).json({ data: skills });
}

export async function addSkillHandler(req: Request, res: Response) {
  const userSkill = await skillsService.addSkill(req.user!.sub, req.body as AddSkillInput);
  res.status(201).json({ data: userSkill });
}

export async function updateSkillHandler(req: Request, res: Response) {
  const { id } = req.params;
  if (!id) throw new ValidationError('id param is required');
  const { proficiency } = req.body as UpdateSkillInput;
  const updated = await skillsService.updateSkill(req.user!.sub, id, proficiency);
  res.status(200).json({ data: updated });
}

export async function removeSkillHandler(req: Request, res: Response) {
  const { id } = req.params;
  if (!id) throw new ValidationError('id param is required');
  await skillsService.removeSkill(req.user!.sub, id);
  res.status(204).send();
}
