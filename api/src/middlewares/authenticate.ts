import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { getEnv } from '../config/env.js';
import { UserModel, type UserRole } from '../models/user.model.js';
import { ForbiddenError, UnauthorizedError } from '../shared/errors.js';

export interface AccessTokenPayload {
  sub: string;
  username: string;
  role: UserRole;
  tv: number;
  type: 'access';
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.header('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('UNAUTHORIZED', 'Missing or malformed Authorization header');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new UnauthorizedError('UNAUTHORIZED', 'Missing access token');
    }

    const env = getEnv();
    let decoded: AccessTokenPayload;
    try {
      decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
    } catch (err) {
      if (err instanceof jwt.TokenExpiredError) {
        throw new UnauthorizedError('TOKEN_EXPIRED', 'Access token has expired');
      }
      throw new UnauthorizedError('UNAUTHORIZED', 'Invalid access token');
    }

    if (decoded.type !== 'access' || !decoded.sub) {
      throw new UnauthorizedError('UNAUTHORIZED', 'Invalid token payload');
    }

    const user = await UserModel.findById(decoded.sub)
      .select('username displayName role isActive tokenVersion teamProfile')
      .lean();

    if (!user) {
      throw new UnauthorizedError('UNAUTHORIZED', 'User account no longer exists');
    }

    if (!user.isActive) {
      throw new ForbiddenError('ACCOUNT_DISABLED', 'This account has been deactivated by an administrator');
    }

    if (user.tokenVersion !== decoded.tv) {
      throw new UnauthorizedError('UNAUTHORIZED', 'Session has been revoked; please sign in again');
    }

    req.user = {
      sub: user._id.toString(),
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      tokenVersion: user.tokenVersion,
      teamProfile: user.teamProfile ?? null
    };

    next();
  } catch (err) {
    next(err);
  }
}
