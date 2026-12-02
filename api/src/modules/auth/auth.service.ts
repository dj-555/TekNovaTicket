import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { getEnv } from '../../config/env.js';
import { UserModel, type UserDoc } from '../../models/user.model.js';
import {
  assertLoginNotRateLimited,
  buildAttemptKey,
  clearLoginAttempts,
  recordFailedLoginAttempt
} from '../../middlewares/rateLimiter.js';
import { ForbiddenError, UnauthorizedError } from '../../shared/errors.js';
import type { AccessTokenPayload } from '../../middlewares/authenticate.js';
import type { LoginInput } from './auth.schemas.js';

const ACCESS_TTL_SECONDS = 15 * 60; // 15 minutes
const REFRESH_TTL_SECONDS = 24 * 60 * 60; // 24 hours (full overnight event)

export interface RefreshTokenPayload {
  sub: string;
  tv: number;
  jti: string;
  type: 'refresh';
}

export interface UserPublicDto {
  _id: string;
  username: string;
  displayName: string;
  role: UserDoc['role'];
  isActive: boolean;
  teamProfile: UserDoc['teamProfile'];
  supportProfile: UserDoc['supportProfile'];
  lastLoginAt: Date | null;
  createdAt: Date;
}

export function toUserPublicDto(user: {
  _id: { toString(): string };
  username: string;
  displayName: string;
  role: UserDoc['role'];
  isActive: boolean;
  teamProfile?: UserDoc['teamProfile'];
  supportProfile?: UserDoc['supportProfile'];
  lastLoginAt?: Date | null;
  createdAt: Date;
}): UserPublicDto {
  return {
    _id: user._id.toString(),
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    isActive: user.isActive,
    teamProfile: user.teamProfile ?? null,
    supportProfile: user.supportProfile ?? null,
    lastLoginAt: user.lastLoginAt ?? null,
    createdAt: user.createdAt
  };
}

function issueTokenPair(user: {
  _id: { toString(): string };
  username: string;
  role: UserDoc['role'];
  tokenVersion: number;
}) {
  const env = getEnv();
  const sub = user._id.toString();

  const accessPayload: AccessTokenPayload = {
    sub,
    username: user.username,
    role: user.role,
    tv: user.tokenVersion,
    type: 'access'
  };

  const refreshPayload: RefreshTokenPayload = {
    sub,
    tv: user.tokenVersion,
    jti: crypto.randomUUID(),
    type: 'refresh'
  };

  const accessToken = jwt.sign(accessPayload, env.JWT_ACCESS_SECRET, {
    expiresIn: ACCESS_TTL_SECONDS
  });

  const refreshToken = jwt.sign(refreshPayload, env.JWT_REFRESH_SECRET, {
    expiresIn: REFRESH_TTL_SECONDS
  });

  return {
    accessToken,
    refreshToken,
    expiresIn: ACCESS_TTL_SECONDS
  };
}

export async function loginUser(input: LoginInput, clientIp: string) {
  const attemptKey = buildAttemptKey(clientIp, input.username);
  await assertLoginNotRateLimited(attemptKey);

  const user = await UserModel.findOne({ username: input.username }).select('+passwordHash');
  if (!user) {
    await recordFailedLoginAttempt(attemptKey);
    throw new UnauthorizedError('INVALID_CREDENTIALS', 'Invalid username or password');
  }

  const passwordOk = await bcrypt.compare(input.password, user.passwordHash);
  if (!passwordOk) {
    await recordFailedLoginAttempt(attemptKey);
    throw new UnauthorizedError('INVALID_CREDENTIALS', 'Invalid username or password');
  }

  if (!user.isActive) {
    throw new ForbiddenError('ACCOUNT_DISABLED', 'This account has been deactivated by an administrator');
  }

  await clearLoginAttempts(attemptKey);

  user.lastLoginAt = new Date();
  await user.save();

  const tokens = issueTokenPair(user);

  return {
    ...tokens,
    user: toUserPublicDto(user)
  };
}

export async function refreshUserSession(refreshToken: string) {
  const env = getEnv();
  let decoded: RefreshTokenPayload;
  try {
    decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as RefreshTokenPayload;
  } catch {
    throw new UnauthorizedError('UNAUTHORIZED', 'Invalid or expired refresh token');
  }

  if (decoded.type !== 'refresh' || !decoded.sub) {
    throw new UnauthorizedError('UNAUTHORIZED', 'Invalid refresh token payload');
  }

  const user = await UserModel.findById(decoded.sub);
  if (!user) {
    throw new UnauthorizedError('UNAUTHORIZED', 'Account no longer exists');
  }

  if (!user.isActive) {
    throw new ForbiddenError('ACCOUNT_DISABLED', 'This account has been deactivated');
  }

  if (user.tokenVersion !== decoded.tv) {
    throw new UnauthorizedError('UNAUTHORIZED', 'Refresh token has been revoked');
  }

  const tokens = issueTokenPair(user);

  return {
    ...tokens,
    user: toUserPublicDto(user)
  };
}

export async function logoutUser(userId: string): Promise<void> {
  await UserModel.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } });
}

export async function getCurrentUserProfile(userId: string): Promise<UserPublicDto> {
  const user = await UserModel.findById(userId).lean();
  if (!user) {
    throw new UnauthorizedError('UNAUTHORIZED', 'User not found');
  }
  return toUserPublicDto(user);
}
