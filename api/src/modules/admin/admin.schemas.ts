import { z } from 'zod';
import { objectIdSchema } from '../../middlewares/validate.js';

export const createUserSchema = z
  .object({
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9_-]{3,32}$/, 'Username must be 3-32 lowercase alphanumeric, _ or -'),
    displayName: z.string().trim().min(2).max(80),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    role: z.enum(['ADMIN', 'SUPPORT', 'TEAM']),
    teamProfile: z
      .object({
        teamCode: z.string().trim().max(20).optional(),
        defaultEmplacement: z.string().trim().max(120).optional()
      })
      .strict()
      .nullable()
      .optional(),
    supportProfile: z
      .object({
        specialties: z.array(z.string().trim().min(1).max(30)).max(8).default([])
      })
      .strict()
      .nullable()
      .optional()
  })
  .strict();

export const updateUserSchema = z
  .object({
    displayName: z.string().trim().min(2).max(80).optional(),
    password: z.string().min(8).max(128).optional(),
    isActive: z.boolean().optional(),
    teamProfile: z
      .object({
        teamCode: z.string().trim().max(20).optional(),
        defaultEmplacement: z.string().trim().max(120).optional()
      })
      .strict()
      .nullable()
      .optional(),
    supportProfile: z
      .object({
        specialties: z.array(z.string().trim().min(1).max(30)).max(8)
      })
      .strict()
      .nullable()
      .optional()
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update'
  });

export const listUsersQuerySchema = z
  .object({
    role: z.enum(['ADMIN', 'SUPPORT', 'TEAM']).optional(),
    isActive: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    q: z.string().trim().max(80).optional()
  })
  .strict();

export const userIdParamsSchema = z.object({ id: objectIdSchema }).strict();

export const listAdminTicketsQuerySchema = z
  .object({
    status: z.enum(['PENDING', 'TAKEN', 'IN_PROGRESS', 'FINISHED', 'CANCELED']).optional(),
    priority: z.enum(['URGENT', 'MEDIUM', 'NORMAL']).optional(),
    limit: z.coerce.number().int().min(1).max(200).default(100)
  })
  .strict();

export const forceReleaseSchema = z
  .object({
    reason: z.string().trim().max(240).optional()
  })
  .strict();

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type ListAdminTicketsQuery = z.infer<typeof listAdminTicketsQuerySchema>;
export type ForceReleaseInput = z.infer<typeof forceReleaseSchema>;
