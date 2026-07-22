import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { getMyCommunitiesHandler } from './communities.controller.js';

export const communitiesRouter = Router();

communitiesRouter.get('/communities/mine', requireAuth, asyncHandler(getMyCommunitiesHandler));
