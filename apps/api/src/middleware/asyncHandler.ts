import type { NextFunction, Request, Response } from 'express';

/**
 * Express 4 does not forward rejected promises from async handlers to
 * next(err) automatically — without this wrapper, a thrown AppError inside
 * an async controller would become an unhandled rejection instead of a
 * proper error response.
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}
