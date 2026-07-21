import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { logger } from '../logger/index.js';
import { AppError, ValidationError } from './AppError.js';

/**
 * Express error middleware. Converts any thrown error into the
 * architecture §6.1 envelope: {"error": {code, message, details, requestId}}.
 * `requestId` is attached by middleware/requestId.ts earlier in the chain.
 */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  const requestId = res.locals.requestId as string | undefined;

  if (err instanceof ZodError) {
    const validationError = new ValidationError('Request validation failed', err.flatten());
    return res.status(validationError.status).json({
      error: {
        code: validationError.code,
        message: validationError.message,
        details: validationError.details,
        requestId,
      },
    });
  }

  if (err instanceof AppError) {
    if (err.status >= 500) {
      logger.error({ err, requestId }, 'Unhandled application error');
    }
    return res.status(err.status).json({
      error: { code: err.code, message: err.message, details: err.details, requestId },
    });
  }

  logger.error({ err, requestId }, 'Unexpected error');
  return res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Something went wrong', requestId },
  });
}
