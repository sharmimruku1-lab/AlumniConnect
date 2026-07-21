import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

/**
 * Attaches a per-request id to res.locals so every log line and every error
 * response can be correlated to one request — architecture §6.1/§16.
 */
export function requestId(_req: Request, res: Response, next: NextFunction) {
  const id = `req_${randomUUID()}`;
  res.locals.requestId = id;
  res.setHeader('X-Request-Id', id);
  next();
}
