import type { Request, Response } from 'express';
import { ValidationError } from '../../platform/errors/AppError.js';
import * as connectionsService from './connections.service.js';
import {
  discoverQuerySchema,
  type RespondConnectionRequestInput,
  type SendConnectionRequestInput,
} from './connections.schema.js';

export async function discoverHandler(req: Request, res: Response) {
  const query = discoverQuerySchema.parse(req.query);
  const result = await connectionsService.discover(req.user!.sub, req.user!.universityId, query);
  res.status(200).json({ data: result.data, pageInfo: { nextCursor: result.nextCursor, hasMore: !!result.nextCursor } });
}

export async function sendRequestHandler(req: Request, res: Response) {
  const { addresseeId } = req.body as SendConnectionRequestInput;
  const connection = await connectionsService.sendRequest(req.user!.sub, addresseeId);
  res.status(201).json({ data: connection });
}

export async function respondRequestHandler(req: Request, res: Response) {
  const { id } = req.params;
  if (!id) throw new ValidationError('id param is required');
  const { status } = req.body as RespondConnectionRequestInput;
  const connection = await connectionsService.respondToRequest(req.user!.sub, id, status);
  res.status(200).json({ data: connection });
}

export async function removeConnectionHandler(req: Request, res: Response) {
  const { id } = req.params;
  if (!id) throw new ValidationError('id param is required');
  await connectionsService.removeConnection(req.user!.sub, id);
  res.status(204).send();
}

export async function listRequestsHandler(req: Request, res: Response) {
  const requests = await connectionsService.listIncomingRequests(req.user!.sub);
  res.status(200).json({ data: requests });
}

export async function listConnectionsHandler(req: Request, res: Response) {
  const connections = await connectionsService.listConnections(req.user!.sub);
  res.status(200).json({ data: connections });
}
