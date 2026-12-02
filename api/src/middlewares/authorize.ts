import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '../models/user.model.js';
import { ForbiddenError, UnauthorizedError } from '../shared/errors.js';

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('UNAUTHORIZED', 'Authentication required'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(
        new ForbiddenError(
          'FORBIDDEN_ROLE',
          `Access restricted to: ${allowedRoles.join(', ')}`
        )
      );
      return;
    }

    next();
  };
}
