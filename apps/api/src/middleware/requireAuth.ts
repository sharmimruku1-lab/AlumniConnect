import type { NextFunction, Request, Response } from 'express';
import { verifyAccessToken, type AccessTokenPayload } from '../platform/auth/jwt.js';
import { UnauthorizedError } from '../platform/errors/AppError.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AccessTokenPayload;
    }
  }
}

/**
 * Verifies the bearer access token and attaches the decoded payload to
 * req.user. Does not touch the database — the token itself carries
 * role/universityId, kept short-lived (15 min) specifically so it's safe
 * to trust without a lookup on every request.
 */
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return next(new UnauthorizedError());
  }

  const token = header.slice('Bearer '.length);
  try {
    req.user = verifyAccessToken(token);
    next();
  } catch {
    next(new UnauthorizedError('Access token is invalid or expired'));
  }
}
