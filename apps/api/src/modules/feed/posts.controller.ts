import type { Request, Response } from 'express';
import { ValidationError } from '../../platform/errors/AppError.js';
import * as postsService from './posts.service.js';
import { listPostsQuerySchema, type CreateCommentInput, type CreatePostInput, type VoteInput } from './posts.schema.js';
import type { ReportPostInput } from './report.schema.js';

function requireParam(req: Request, name: string): string {
  const value = req.params[name];
  if (!value) throw new ValidationError(`${name} param is required`);
  return value;
}

export async function listPostsHandler(req: Request, res: Response) {
  const communityId = requireParam(req, 'id');
  const query = listPostsQuerySchema.parse(req.query);
  const result = await postsService.listPosts(req.user!.sub, communityId, query.cursor, query.limit);
  res.status(200).json({ data: result.data, pageInfo: { nextCursor: result.nextCursor, hasMore: !!result.nextCursor } });
}

export async function createPostHandler(req: Request, res: Response) {
  const communityId = requireParam(req, 'id');
  const post = await postsService.createPost(req.user!.sub, communityId, req.body as CreatePostInput);
  res.status(201).json({ data: post });
}

export async function likePostHandler(req: Request, res: Response) {
  const postId = requireParam(req, 'id');
  await postsService.likePost(req.user!.sub, postId);
  res.status(204).send();
}

export async function unlikePostHandler(req: Request, res: Response) {
  const postId = requireParam(req, 'id');
  await postsService.unlikePost(req.user!.sub, postId);
  res.status(204).send();
}

export async function addCommentHandler(req: Request, res: Response) {
  const postId = requireParam(req, 'id');
  const { text } = req.body as CreateCommentInput;
  const comment = await postsService.addComment(req.user!.sub, postId, text);
  res.status(201).json({ data: comment });
}

export async function voteHandler(req: Request, res: Response) {
  const postId = requireParam(req, 'id');
  const { optionId } = req.body as VoteInput;
  await postsService.voteInPoll(req.user!.sub, postId, optionId);
  res.status(204).send();
}

export async function reportPostHandler(req: Request, res: Response) {
  const postId = requireParam(req, 'id');
  const { reason } = req.body as ReportPostInput;
  await postsService.reportPost(req.user!.sub, postId, reason);
  // 204 with an empty body — same as like/unlike. A bare 201 made the web
  // client try to JSON-parse nothing and the Report button looked broken.
  res.status(204).send();
}
