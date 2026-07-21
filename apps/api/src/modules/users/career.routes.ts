import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateBody } from '../../middleware/validateBody.js';
import {
  addCareerHandler,
  deleteCareerHandler,
  listCareerHandler,
  updateCareerHandler,
} from './career.controller.js';
import { createCareerEntrySchema, updateCareerEntrySchema } from './career.schema.js';

export const careerRouter = Router();

careerRouter.get('/me/career', requireAuth, asyncHandler(listCareerHandler));
careerRouter.post(
  '/me/career',
  requireAuth,
  validateBody(createCareerEntrySchema),
  asyncHandler(addCareerHandler),
);
careerRouter.patch(
  '/me/career/:id',
  requireAuth,
  validateBody(updateCareerEntrySchema),
  asyncHandler(updateCareerHandler),
);
careerRouter.delete('/me/career/:id', requireAuth, asyncHandler(deleteCareerHandler));
