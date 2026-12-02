import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.header('X-Request-Id');
  const requestId =
    incoming && /^[a-zA-Z0-9_-]{4,64}$/.test(incoming)
      ? incoming
      : `req_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}
