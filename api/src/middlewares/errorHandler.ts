import type { NextFunction, Request, Response } from 'express';
import { AppError, RateLimitError } from '../shared/errors.js';
import { logger } from '../shared/logger.js';
import { sendError } from '../shared/response.js';

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): Response {
  // Handle malformed JSON syntax errors from express.json()
  if (
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    (err as { type?: string }).type === 'entity.parse.failed'
  ) {
    return sendError(res, 400, 'MALFORMED_JSON', 'Malformed JSON request body', req);
  }

  if (err instanceof RateLimitError) {
    res.setHeader('Retry-After', String(err.retryAfterSeconds));
    return sendError(res, err.statusCode, err.code, err.message, req, err.details);
  }

  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.code, err.message, req, err.details);
  }

  // Handle MongoDB duplicate key errors gracefully
  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  ) {
    return sendError(res, 409, 'USERNAME_ALREADY_EXISTS', 'Duplicate resource conflict', req);
  }

  logger.error(
    {
      err,
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl
    },
    'Unhandled server error'
  );

  return sendError(
    res,
    500,
    'INTERNAL_SERVER_ERROR',
    'An unexpected internal server error occurred',
    req
  );
}
