import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type {
  ApiErrorEnvelope,
  ApiSuccessEnvelope,
  TicketDto,
  TicketPriority
} from '../../core/models/domain.models';
import { SoundAlertService } from '../../core/services/sound-alert.service';
import { ToastService } from '../../core/services/toast.service';

@Injectable({ providedIn: 'root' })
export class TeamTicketStore {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly sound = inject(SoundAlertService);
  private prevStatuses = new Map<string, string>();
  private hasInitialSync = false;

  private readonly _tickets = signal<TicketDto[]>([]);
  private readonly _loading = signal(false);
  private readonly _submitting = signal(false);
  private readonly _mutatingId = signal<string | null>(null);

  readonly tickets = this._tickets.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly submitting = this._submitting.asReadonly();
  readonly mutatingId = this._mutatingId.asReadonly();

  readonly activeTickets = computed(() =>
    this._tickets().filter(
      (t) => t.status === 'PENDING' || t.status === 'TAKEN' || t.status === 'IN_PROGRESS'
    )
  );
  readonly historyTickets = computed(() =>
    this._tickets().filter((t) => t.status === 'FINISHED' || t.status === 'CANCELED')
  );
  readonly canCreateTicket = computed(() => this.activeTickets().length < 2);

  async loadTickets(showInitialLoader = false): Promise<void> {
    if (showInitialLoader) this._loading.set(true);
    try {
      const res = await firstValueFrom(
        this.http.get<ApiSuccessEnvelope<{ tickets: TicketDto[] }>>('/tickets')
      );
      if (this.hasInitialSync) {
        const changed = res.data.tickets.some((t) => {
          const prev = this.prevStatuses.get(t._id);
          return prev !== undefined && prev !== t.status;
        });
        if (changed) {
          this.sound.playStatusUpdateChime();
        }
      }
      this.prevStatuses = new Map(res.data.tickets.map((t) => [t._id, t.status]));
      this.hasInitialSync = true;
      this._tickets.set(res.data.tickets);
    } catch {
      // Silent retry on next poll
    } finally {
      if (showInitialLoader) this._loading.set(false);
    }
  }

  async createTicket(payload: {
    priority: TicketPriority;
    emplacement: string;
    note: string;
  }): Promise<boolean> {
    this._submitting.set(true);
    try {
      const res = await firstValueFrom(
        this.http.post<ApiSuccessEnvelope<{ ticket: TicketDto }>>('/tickets', payload)
      );
      this._tickets.update((list) => [res.data.ticket, ...list]);
      this.toast.success(
        `Ticket #${res.data.ticket.ticketNumber} submitted! Queue position #${res.data.ticket.queuePosition ?? 1}.`
      );
      return true;
    } catch (err) {
      this.surfaceError(err, 'Failed to submit support ticket.');
      return false;
    } finally {
      this._submitting.set(false);
    }
  }

  async updatePendingTicket(
    ticketId: string,
    payload: { priority?: TicketPriority; emplacement?: string; note?: string }
  ): Promise<boolean> {
    this._mutatingId.set(ticketId);
    try {
      const res = await firstValueFrom(
        this.http.patch<ApiSuccessEnvelope<{ ticket: TicketDto }>>(`/tickets/${ticketId}`, payload)
      );
      this._tickets.update((list) =>
        list.map((t) => (t._id === ticketId ? { ...t, ...res.data.ticket } : t))
      );
      this.toast.success('Ticket details updated.');
      return true;
    } catch (err) {
      this.surfaceError(err, 'Could not update ticket.');
      await this.loadTickets(false);
      return false;
    } finally {
      this._mutatingId.set(null);
    }
  }

  async cancelTicket(ticketId: string): Promise<void> {
    this._mutatingId.set(ticketId);
    try {
      await firstValueFrom(this.http.delete(`/tickets/${ticketId}`));
      this.toast.info('Ticket canceled.');
      await this.loadTickets(false);
    } catch (err) {
      this.surfaceError(err, 'Could not cancel ticket.');
      await this.loadTickets(false);
    } finally {
      this._mutatingId.set(null);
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
