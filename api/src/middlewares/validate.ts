import type { NextFunction, Request, Response } from 'express';
import { z, type ZodSchema } from 'zod';
import { BadRequestError, ValidationError } from '../shared/errors.js';

export const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, 'Invalid ObjectId format');

interface ValidationTargets {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
}

export function validate(targets: ValidationTargets) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (targets.params) {
        const parsedParams = targets.params.safeParse(req.params);
        if (!parsedParams.success) {
          throw new BadRequestError('MALFORMED_JSON', 'Invalid URL parameters', {
            fieldErrors: parsedParams.error.flatten().fieldErrors
          });
        }
        req.params = parsedParams.data as Request['params'];
      }

      if (targets.query) {
        const parsedQuery = targets.query.safeParse(req.query);
        if (!parsedQuery.success) {
          throw new ValidationError('Invalid query parameters', {
            fieldErrors: parsedQuery.error.flatten().fieldErrors
          });
        }
        req.query = parsedQuery.data as Request['query'];
      }

      if (targets.body) {
        const parsedBody = targets.body.safeParse(req.body);
        if (!parsedBody.success) {
          throw new ValidationError('Validation failed', {
            fieldErrors: parsedBody.error.flatten().fieldErrors
          });
        }
        req.body = parsedBody.data;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
