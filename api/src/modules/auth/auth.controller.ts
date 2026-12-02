import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import type { LoginInput, RefreshInput } from './auth.schemas.js';
import {
  getCurrentUserProfile,
  loginUser,
  logoutUser,
  refreshUserSession
} from './auth.service.js';

export async function handleLogin(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = req.body as LoginInput;
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const result = await loginUser(body, clientIp);
    sendSuccess(res, 200, result, req);
  } catch (err) {
    next(err);
  }
}

export async function handleRefresh(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = req.body as RefreshInput;
    const result = await refreshUserSession(body.refreshToken);
    sendSuccess(res, 200, result, req);
  } catch (err) {
    next(err);
  }
}

export async function handleLogout(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (req.user) {
      await logoutUser(req.user.sub);
    }
    sendSuccess(res, 200, { loggedOut: true }, req);
  } catch (err) {
    next(err);
  }
}

export async function handleGetMe(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await getCurrentUserProfile(req.user!.sub);
    sendSuccess(res, 200, { user }, req);
  } catch (err) {
    next(err);
  }
}
