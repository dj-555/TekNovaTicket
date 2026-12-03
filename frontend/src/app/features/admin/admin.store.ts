import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type {
  ApiErrorEnvelope,
  ApiSuccessEnvelope,
  TicketDto,
  UserDto,
  UserRole
} from '../../core/models/domain.models';
import { ToastService } from '../../core/services/toast.service';

export interface AdminStatsDto {
  counts: {
    pending: number;
    taken: number;
    takenEnRoute: number;
    inProgress: number;
    finished: number;
    canceled: number;
    byPriorityPending: {
      URGENT: number;
      MEDIUM: number;
      NORMAL: number;
    };
    byPriorityTotal: {
      URGENT: number;
      MEDIUM: number;
      NORMAL: number;
    };
  };
  sla: {
    avgWaitTimeSeconds: number;
    oldestPendingSeconds: number;
    avgResolutionTimeSeconds: number;
  };
  supportAgents: {
    totalActiveAccounts: number;
    currentlyBusyCount: number;
    availableCount: number;
  };
  mentorBoard: Array<{
    _id: string;
    username: string;
    displayName: string;
    resolvedCount: number;
    avgFixSeconds: number;
    currentTicket: {
      ticketNumber: number;
      teamDisplayName: string;
      emplacement: string;
      status: 'TAKEN' | 'IN_PROGRESS';
      priority: 'URGENT' | 'MEDIUM' | 'NORMAL';
      takenAt: string | null;
      inProgressAt: string | null;
    } | null;
  }>;
  topTeams: Array<{
    teamId: string;
    displayName: string;
    totalTickets: number;
    finishedTickets: number;
    urgentTickets: number;
  }>;
  recentEvents: Array<{
    _id: string;
    action: string;
    fromStatus: string | null;
    toStatus: string;
    createdAt: string;
    ticketNumber: number | null;
    teamDisplayName: string;
    emplacement: string;
    actorName: string;
    actorRole: string;
  }>;
  stuckTickets: Array<{
    _id: string;
    ticketNumber: number;
    teamDisplayName: string;
    emplacement: string;
    takenByDisplayName: string;
    takenAt: string;
    takenDurationSeconds: number;
  }>;
}

@Injectable({ providedIn: 'root' })
export class AdminStore {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);

  private readonly _stats = signal<AdminStatsDto | null>(null);
  private readonly _users = signal<UserDto[]>([]);
  private readonly _tickets = signal<TicketDto[]>([]);
  private readonly _loading = signal(false);

  readonly stats = this._stats.asReadonly();
  readonly users = this._users.asReadonly();
  readonly tickets = this._tickets.asReadonly();
  readonly loading = this._loading.asReadonly();

  async loadStats(): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.get<ApiSuccessEnvelope<AdminStatsDto>>('/admin/stats')
      );
      this._stats.set(res.data);
    } catch {
      // Keep last known stats
    }
  }

  async loadUsers(role?: UserRole): Promise<void> {
    this._loading.set(true);
    try {
      const url = role ? `/admin/users?role=${role}` : '/admin/users';
      const res = await firstValueFrom(
        this.http.get<ApiSuccessEnvelope<{ users: UserDto[] }>>(url)
      );
      this._users.set(res.data.users);
    } finally {
      this._loading.set(false);
    }
  }

  async createUser(payload: {
    username: string;
    displayName: string;
    password: string;
    role: UserRole;
    teamProfile?: { teamCode?: string; defaultEmplacement?: string } | null;
    supportProfile?: { specialties: string[] } | null;
  }): Promise<UserDto | null> {
    try {
      const res = await firstValueFrom(
        this.http.post<ApiSuccessEnvelope<{ user: UserDto }>>('/admin/users', payload)
      );
      this._users.update((list) => [res.data.user, ...list]);
      this.toast.success(`Provisioned ${res.data.user.role} account "${res.data.user.username}".`);
      return res.data.user;
    } catch (err) {
      this.surfaceError(err, 'Failed to create account.');
      return null;
    }
  }

  async toggleUserActive(user: UserDto): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.patch<ApiSuccessEnvelope<{ user: UserDto }>>(`/admin/users/${user._id}`, {
          isActive: !user.isActive
        })
      );
      this._users.update((list) =>
        list.map((u) => (u._id === user._id ? res.data.user : u))
      );
      this.toast.info(
        `${res.data.user.username} is now ${res.data.user.isActive ? 'Active' : 'Disabled'}.`
      );
    } catch (err) {
      this.surfaceError(err, 'Failed to update user status.');
    }
  }

  async resetUserPassword(userId: string, password: string): Promise<boolean> {
    try {
      await firstValueFrom(this.http.patch(`/admin/users/${userId}`, { password }));
      this.toast.success('Password reset and existing sessions revoked.');
      return true;
    } catch (err) {
      this.surfaceError(err, 'Failed to reset password.');
      return false;
    }
  }

  async loadAllTickets(status?: string): Promise<void> {
    this._loading.set(true);
    try {
      const url = status ? `/admin/tickets?status=${status}` : '/admin/tickets';
      const res = await firstValueFrom(
        this.http.get<ApiSuccessEnvelope<{ tickets: TicketDto[] }>>(url)
      );
      this._tickets.set(res.data.tickets);
    } finally {
      this._loading.set(false);
    }
  }

  async forceReleaseTicket(ticketId: string, reason = 'Admin intervention'): Promise<void> {
    try {
      await firstValueFrom(
        this.http.post(`/admin/tickets/${ticketId}/force-release`, { reason })
      );
      this.toast.warning('Ticket force-released back to FIFO queue.');
      await Promise.all([this.loadStats(), this.loadAllTickets()]);
    } catch (err) {
      this.surfaceError(err, 'Failed to force-release ticket.');
    }
  }

  private surfaceError(err: unknown, fallback: string): void {
    if (err instanceof HttpErrorResponse) {
      const apiErr = err.error as ApiErrorEnvelope | undefined;
      this.toast.error(apiErr?.error?.message ?? fallback);
    } else {
      this.toast.error(fallback);
    }
  }
}
