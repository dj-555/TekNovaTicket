import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import type {
  CreateTicketInput,
  FinishTicketInput,
  ListTeamTicketsQuery,
  QueueQuery,
  ReleaseTicketInput,
  UpdatePendingTicketInput
} from './tickets.schemas.js';
import {
  cancelPendingTicket,
  createTicket,
  finishTicket,
  getSupportQueue,
  getSupportResolvedHistory,
  getTicketDetails,
  listTeamTickets,
  releaseTicket,
  startFixingTicket,
  takeTicket,
  updatePendingTicket
} from './tickets.service.js';

export async function handleCreateTicket(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ticket = await createTicket(req.body as CreateTicketInput, req.user!);
    sendSuccess(res, 201, { ticket }, req);
  } catch (err) {
    next(err);
  }
}

export async function handleListTeamTickets(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as ListTeamTicketsQuery;
    const { tickets } = await listTeamTickets(req.user!.sub, query);
    sendSuccess(res, 200, { tickets }, req);
  } catch (err) {
    next(err);
  }
}

export async function handleGetSupportQueue(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as QueueQuery;
    const { data } = await getSupportQueue(req.user!.sub, query);
    sendSuccess(res, 200, data, req);
  } catch (err) {
    next(err);
  }
}

export async function handleGetSupportResolved(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tickets = await getSupportResolvedHistory(req.user!.sub);
    sendSuccess(res, 200, { tickets }, req);
  } catch (err) {
    next(err);
  }
}

export async function handleGetTicketDetails(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const details = await getTicketDetails(String(req.params.id), req.user!);
    sendSuccess(res, 200, details, req);
  } catch (err) {
    next(err);
  }
}

export async function handleUpdatePendingTicket(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ticket = await updatePendingTicket(
      String(req.params.id),
      req.body as UpdatePendingTicketInput,
      req.user!
    );
    sendSuccess(res, 200, { ticket }, req);
  } catch (err) {
    next(err);
  }
}

export async function handleCancelPendingTicket(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ticket = await cancelPendingTicket(String(req.params.id), req.user!);
    sendSuccess(res, 200, { ticket }, req);
  } catch (err) {
    next(err);
  }
}

export async function handleTakeTicket(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ticket = await takeTicket(String(req.params.id), req.user!);
    sendSuccess(res, 200, { ticket }, req);
  } catch (err) {
    next(err);
  }
}

export async function handleStartFixingTicket(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ticket = await startFixingTicket(String(req.params.id), req.user!);
    sendSuccess(res, 200, { ticket }, req);
  } catch (err) {
    next(err);
  }
}

export async function handleReleaseTicket(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ticket = await releaseTicket(
      String(req.params.id),
      req.user!,
      (req.body ?? {}) as ReleaseTicketInput
    );
    sendSuccess(res, 200, { ticket }, req);
  } catch (err) {
    next(err);
  }
}

export async function handleFinishTicket(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ticket = await finishTicket(
      String(req.params.id),
      req.user!,
      (req.body ?? {}) as FinishTicketInput
    );
    sendSuccess(res, 200, { ticket }, req);
  } catch (err) {
    next(err);
  }
}
