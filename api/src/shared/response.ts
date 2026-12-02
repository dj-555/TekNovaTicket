import type { Response, Request } from 'express';
import type { ErrorCode } from './errors.js';

export function sendSuccess<T>(
  res: Response,
  statusCode: number,
  data: T,
  req: Request
): Response {
  return res.status(statusCode).json({
    success: true,
    data,
    meta: {
      timestamp: new Date().toISOString(),
      requestId: req.requestId ?? 'req_unknown'
    }
  });
}

export function sendError(
  res: Response,
  statusCode: number,
  code: ErrorCode,
  message: string,
  req: Request,
  details?: Record<string, unknown>
): Response {
  return res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
      requestId: req.requestId ?? 'req_unknown'
    }
  });
}
