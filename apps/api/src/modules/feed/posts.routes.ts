import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateBody } from '../../middleware/validateBody.js';
import {
  addCommentHandler,
  createPostHandler,
  likePostHandler,
  listPostsHandler,
  reportPostHandler,
  unlikePostHandler,
  voteHandler,
} from './posts.controller.js';
import { createCommentSchema, createPostSchema, voteSchema } from './posts.schema.js';
import { reportPostSchema } from './report.schema.js';

export const postsRouter = Router();

postsRouter.get('/communities/:id/posts', requireAuth, asyncHandler(listPostsHandler));
postsRouter.post(
  '/communities/:id/posts',
  requireAuth,
  validateBody(createPostSchema),
  asyncHandler(createPostHandler),
);

postsRouter.post('/posts/:id/like', requireAuth, asyncHandler(likePostHandler));
postsRouter.delete('/posts/:id/like', requireAuth, asyncHandler(unlikePostHandler));
postsRouter.post(
  '/posts/:id/comments',
  requireAuth,
  validateBody(createCommentSchema),
  asyncHandler(addCommentHandler),
);
postsRouter.post('/posts/:id/vote', requireAuth, validateBody(voteSchema), asyncHandler(voteHandler));
postsRouter.post(
  '/posts/:id/report',
  requireAuth,
  validateBody(reportPostSchema),
  asyncHandler(reportPostHandler),
);
