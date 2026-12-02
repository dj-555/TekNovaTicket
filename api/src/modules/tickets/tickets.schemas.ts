import { z } from 'zod';
import { objectIdSchema } from '../../middlewares/validate.js';

export const createTicketSchema = z
  .object({
    priority: z.enum(['URGENT', 'MEDIUM', 'NORMAL']).default('NORMAL'),
    emplacement: z
      .string()
      .trim()
      .min(3, 'Emplacement must be at least 3 characters')
      .max(120, 'Emplacement must be at most 120 characters'),
    note: z
      .string()
      .trim()
      .min(10, 'Please describe your issue in at least 10 characters')
      .max(1000, 'Note must be at most 1000 characters')
  })
  .strict();

export const updatePendingTicketSchema = z
  .object({
    priority: z.enum(['URGENT', 'MEDIUM', 'NORMAL']).optional(),
    emplacement: z.string().trim().min(3).max(120).optional(),
    note: z.string().trim().min(10).max(1000).optional()
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update'
  });

export const listTeamTicketsQuerySchema = z
  .object({
    status: z.enum(['ACTIVE', 'HISTORY', 'ALL']).default('ALL')
  })
  .strict();

export const queueQuerySchema = z
  .object({
    priority: z.enum(['URGENT', 'MEDIUM', 'NORMAL']).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50)
  })
  .strict();

export const ticketIdParamsSchema = z
  .object({
    id: objectIdSchema
  })
  .strict();

export const releaseTicketSchema = z
  .object({
    reason: z.string().trim().max(240).optional()
  })
  .strict();

export const finishTicketSchema = z
  .object({
    resolutionNote: z.string().trim().max(500).optional()
  })
  .strict();

export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type UpdatePendingTicketInput = z.infer<typeof updatePendingTicketSchema>;
export type ListTeamTicketsQuery = z.infer<typeof listTeamTicketsQuerySchema>;
export type QueueQuery = z.infer<typeof queueQuerySchema>;
export type ReleaseTicketInput = z.infer<typeof releaseTicketSchema>;
export type FinishTicketInput = z.infer<typeof finishTicketSchema>;
