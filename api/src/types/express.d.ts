import type { Types } from 'mongoose';

export type UserRole = 'ADMIN' | 'SUPPORT' | 'TEAM';

export interface AuthenticatedUser {
  sub: string;
  username: string;
  displayName: string;
  role: UserRole;
  tokenVersion: number;
  teamProfile?: {
    teamCode?: string;
    defaultEmplacement?: string;
  } | null;
}

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      user?: AuthenticatedUser;
    }
  }
}

export type ObjectIdLike = Types.ObjectId | string;
