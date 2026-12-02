import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import type {
  CreateUserInput,
  ForceReleaseInput,
  ListAdminTicketsQuery,
  ListUsersQuery,
  UpdateUserInput
} from './admin.schemas.js';
import {
  createUser,
  forceReleaseTicketByAdmin,
  getAdminStats,
  getUserById,
  listAllTicketsForAdmin,
  listUsers,
  updateUser
} from './admin.service.js';

export async function handleListUsers(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as ListUsersQuery;
    const users = await listUsers(query);
    sendSuccess(res, 200, { users }, req);
  } catch (err) {
    next(err);
  }
}

export async function handleCreateUser(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = req.body as CreateUserInput;
    const user = await createUser(body, req.user!.sub);
    sendSuccess(res, 201, { user }, req);
  } catch (err) {
    next(err);
  }
}

export async function handleGetUser(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await getUserById(String(req.params.id));
    sendSuccess(res, 200, { user }, req);
  } catch (err) {
    next(err);
  }
}

export async function handleUpdateUser(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = req.body as UpdateUserInput;
    const user = await updateUser(String(req.params.id), body);
    sendSuccess(res, 200, { user }, req);
  } catch (err) {
    next(err);
  }
}

export async function handleGetAdminStats(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const stats = await getAdminStats();
    sendSuccess(res, 200, stats, req);
  } catch (err) {
    next(err);
  }
}

export async function handleListAdminTickets(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as ListAdminTicketsQuery;
    const tickets = await listAllTicketsForAdmin(query);
    sendSuccess(res, 200, { tickets }, req);
  } catch (err) {
    next(err);
  }
}

export async function handleForceReleaseTicket(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = (req.body ?? {}) as ForceReleaseInput;
    const ticket = await forceReleaseTicketByAdmin(
      String(req.params.id),
      req.user!.sub,
      req.user!.role,
      body
    );
    sendSuccess(res, 200, { ticket }, req);
  } catch (err) {
    next(err);
  }
}
