import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate } from '../../middlewares/validate.js';
import {
  handleCancelPendingTicket,
  handleCreateTicket,
  handleFinishTicket,
  handleGetSupportQueue,
  handleGetSupportResolved,
  handleGetTicketDetails,
  handleListTeamTickets,
  handleReleaseTicket,
  handleStartFixingTicket,
  handleTakeTicket,
  handleUpdatePendingTicket
} from './tickets.controller.js';
import {
  createTicketSchema,
  finishTicketSchema,
  listTeamTicketsQuerySchema,
  queueQuerySchema,
  releaseTicketSchema,
  ticketIdParamsSchema,
  updatePendingTicketSchema
} from './tickets.schemas.js';

export const ticketsRouter = Router();

ticketsRouter.use(authenticate);

// Tech Support & Admin live FIFO queue & history (must be registered before /:id)
ticketsRouter.get(
  '/queue',
  authorize('SUPPORT', 'ADMIN'),
  validate({ query: queueQuerySchema }),
  handleGetSupportQueue
);

ticketsRouter.get(
  '/resolved',
  authorize('SUPPORT', 'ADMIN'),
  handleGetSupportResolved
);

// Team ticket creation & own-ticket listing
ticketsRouter.post(
  '/',
  authorize('TEAM'),
  validate({ body: createTicketSchema }),
  handleCreateTicket
);

ticketsRouter.get(
  '/',
  authorize('TEAM'),
  validate({ query: listTeamTicketsQuerySchema }),
  handleListTeamTickets
);

// Single ticket inspection & lifecycle mutations
ticketsRouter.get(
  '/:id',
  authorize('TEAM', 'SUPPORT', 'ADMIN'),
  validate({ params: ticketIdParamsSchema }),
  handleGetTicketDetails
);

ticketsRouter.patch(
  '/:id',
  authorize('TEAM'),
  validate({ params: ticketIdParamsSchema, body: updatePendingTicketSchema }),
  handleUpdatePendingTicket
);

ticketsRouter.delete(
  '/:id',
  authorize('TEAM', 'ADMIN'),
  validate({ params: ticketIdParamsSchema }),
  handleCancelPendingTicket
);

ticketsRouter.post(
  '/:id/take',
  authorize('SUPPORT', 'ADMIN'),
  validate({ params: ticketIdParamsSchema }),
  handleTakeTicket
);

ticketsRouter.post(
  '/:id/start-fix',
  authorize('SUPPORT', 'ADMIN'),
  validate({ params: ticketIdParamsSchema }),
  handleStartFixingTicket
);

ticketsRouter.post(
  '/:id/release',
  authorize('SUPPORT', 'ADMIN'),
  validate({ params: ticketIdParamsSchema, body: releaseTicketSchema }),
  handleReleaseTicket
);

ticketsRouter.post(
  '/:id/finish',
  authorize('SUPPORT', 'ADMIN'),
  validate({ params: ticketIdParamsSchema, body: finishTicketSchema }),
  handleFinishTicket
);
