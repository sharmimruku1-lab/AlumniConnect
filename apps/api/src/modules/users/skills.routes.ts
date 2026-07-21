import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateBody } from '../../middleware/validateBody.js';
import {
  addSkillHandler,
  listCatalogHandler,
  listOwnSkillsHandler,
  removeSkillHandler,
  updateSkillHandler,
} from './skills.controller.js';
import { addSkillSchema, updateSkillSchema } from './skills.schema.js';

export const skillsRouter = Router();

skillsRouter.get('/skills', requireAuth, asyncHandler(listCatalogHandler));
skillsRouter.get('/me/skills', requireAuth, asyncHandler(listOwnSkillsHandler));
skillsRouter.post('/me/skills', requireAuth, validateBody(addSkillSchema), asyncHandler(addSkillHandler));
skillsRouter.patch(
  '/me/skills/:id',
  requireAuth,
  validateBody(updateSkillSchema),
  asyncHandler(updateSkillHandler),
);
skillsRouter.delete('/me/skills/:id', requireAuth, asyncHandler(removeSkillHandler));
