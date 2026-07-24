import type { Request, Response } from 'express';
import { ValidationError } from '../../platform/errors/AppError.js';
import * as statsService from './stats.service.js';
import * as verificationService from './verification.service.js';
import * as moderationService from './moderation.service.js';

function requireParam(req: Request, name: string): string {
  const value = req.params[name];
  if (!value) throw new ValidationError(`${name} param is required`);
  return value;
}

export async function getStatsHandler(req: Request, res: Response) {
  const stats = await statsService.getStats(req.user!.sub);
  res.status(200).json({ data: stats });
}

export async function listVerificationQueueHandler(req: Request, res: Response) {
  const queue = await verificationService.listQueue(req.user!.sub);
  res.status(200).json({ data: queue });
}

export async function approveVerificationHandler(req: Request, res: Response) {
  const userId = requireParam(req, 'userId');
  await verificationService.approve(req.user!.sub, userId);
  res.status(204).send();
}

export async function rejectVerificationHandler(req: Request, res: Response) {
  const userId = requireParam(req, 'userId');
  await verificationService.reject(req.user!.sub, userId);
  res.status(204).send();
}

export async function listModerationQueueHandler(req: Request, res: Response) {
  const queue = await moderationService.listQueue(req.user!.sub);
  res.status(200).json({ data: queue });
}

export async function dismissReportHandler(req: Request, res: Response) {
  const reportId = requireParam(req, 'reportId');
  await moderationService.dismiss(req.user!.sub, reportId);
  res.status(204).send();
}

export async function removeReportedPostHandler(req: Request, res: Response) {
  const reportId = requireParam(req, 'reportId');
  await moderationService.remove(req.user!.sub, reportId);
  res.status(204).send();
}
