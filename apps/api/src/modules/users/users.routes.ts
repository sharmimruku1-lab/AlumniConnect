import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateBody } from '../../middleware/validateBody.js';
import { getAlumniByIdHandler, getMeHandler, updateMeHandler } from './users.controller.js';
import { updateProfileSchema } from './users.schema.js';

export const usersRouter = Router();

usersRouter.get('/me', requireAuth, asyncHandler(getMeHandler));
usersRouter.patch('/me', requireAuth, validateBody(updateProfileSchema), asyncHandler(updateMeHandler));
usersRouter.get('/alumni/:id', requireAuth, asyncHandler(getAlumniByIdHandler));
