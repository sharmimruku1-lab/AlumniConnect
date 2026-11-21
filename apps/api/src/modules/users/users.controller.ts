import type { Request, Response } from 'express';
import { ValidationError } from '../../platform/errors/AppError.js';
import * as usersService from './users.service.js';
import type { UpdateProfileInput } from './users.schema.js';

export async function getMeHandler(req: Request, res: Response) {
  const profile = await usersService.getOwnProfile(req.user!.sub);
  res.status(200).json({ data: profile });
}

export async function updateMeHandler(req: Request, res: Response) {
  const updated = await usersService.updateOwnProfile(req.user!.sub, req.body as UpdateProfileInput);
  res.status(200).json({ data: updated });
}

export async function getAlumniByIdHandler(req: Request, res: Response) {
  const { id } = req.params;
  if (!id) throw new ValidationError('id param is required');
  const profile = await usersService.getProfileForViewer(req.user!, id);
  res.status(200).json({ data: profile });
}
