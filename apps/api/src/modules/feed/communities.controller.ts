import type { Request, Response } from 'express';
import * as communitiesService from './communities.service.js';

export async function getMyCommunitiesHandler(req: Request, res: Response) {
  const communities = await communitiesService.getMyCommunities(req.user!.sub);
  res.status(200).json({ data: communities });
}
