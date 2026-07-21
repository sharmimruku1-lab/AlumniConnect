import type { NextFunction, Request, Response } from 'express';
import type { ZodSchema } from 'zod';

/**
 * Parses req.body against the given Zod schema, replacing it with the
 * parsed (and thus typed + defaulted) value. Throws ZodError on failure,
 * which platform/errors/errorHandler.ts converts into the standard
 * VALIDATION_ERROR envelope.
 */
export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction) => {
    req.body = schema.parse(req.body);
    next();
  };
}
