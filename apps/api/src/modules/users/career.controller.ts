import type { Request, Response } from 'express';
import { ValidationError } from '../../platform/errors/AppError.js';
import * as careerService from './career.service.js';
import type { CreateCareerEntryInput, UpdateCareerEntryInput } from './career.schema.js';

export async function listCareerHandler(req: Request, res: Response) {
  const entries = await careerService.listOwnCareerEntries(req.user!.sub);
  res.status(200).json({ data: entries });
}

export async function addCareerHandler(req: Request, res: Response) {
  const entry = await careerService.addCareerEntry(req.user!.sub, req.body as CreateCareerEntryInput);
  res.status(201).json({ data: entry });
}

export async function updateCareerHandler(req: Request, res: Response) {
  const { id } = req.params;
  if (!id) throw new ValidationError('id param is required');
  const updated = await careerService.updateCareerEntry(req.user!.sub, id, req.body as UpdateCareerEntryInput);
  res.status(200).json({ data: updated });
}

export async function deleteCareerHandler(req: Request, res: Response) {
  const { id } = req.params;
  if (!id) throw new ValidationError('id param is required');
  await careerService.deleteCareerEntry(req.user!.sub, id);
  res.status(204).send();
}
