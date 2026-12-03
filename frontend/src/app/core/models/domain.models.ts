export type UserRole = 'ADMIN' | 'SUPPORT' | 'TEAM';
export type TicketPriority = 'URGENT' | 'MEDIUM' | 'NORMAL';
export type TicketStatus = 'PENDING' | 'TAKEN' | 'IN_PROGRESS' | 'FINISHED' | 'CANCELED';

export interface TeamProfile {
  teamCode?: string;
  defaultEmplacement?: string;
}

export interface SupportProfile {
  specialties: string[];
}

export interface UserDto {
  _id: string;
  username: string;
  displayName: string;
  role: UserRole;
  isActive: boolean;
  teamProfile: TeamProfile | null;
  supportProfile: SupportProfile | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface TicketDto {
  _id: string;
  ticketNumber: number;
  teamId: string;
  teamSnapshot: {
    username: string;
    displayName: string;
    teamCode?: string;
  };
  priority: TicketPriority;
  status: TicketStatus;
  emplacement: string;
  note: string;
  takenBy: string | null;
  takenBySnapshot: {
    _id: string;
    displayName: string;
  } | null;
  resolutionNote: string | null;
  releaseCount: number;
  queuePosition?: number | null;
  createdAt: string;
  updatedAt: string;
  takenAt: string | null;
  inProgressAt: string | null;
  finishedAt: string | null;
  canceledAt: string | null;
}

export interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
  meta: {
    timestamp: string;
    requestId: string;
  };
}

export interface ApiErrorEnvelope {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
    requestId: string;
  };
}
