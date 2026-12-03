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

export type QueuePriorityFilter = 'ALL' | TicketPriority;

interface QueueApiData {
  myActiveTickets: TicketDto[];
  queue: TicketDto[];
  summary: {
    totalPending: number;
    urgentPending: number;
    mediumPending: number;
    normalPending: number;
  };
}

@Injectable({ providedIn: 'root' })
export class QueueStore {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly sound = inject(SoundAlertService);
  private hasInitialSync = false;
  private knownPendingIds = new Set<string>();

  private readonly _queue = signal<TicketDto[]>([]);
  private readonly _myActiveTickets = signal<TicketDto[]>([]);
  private readonly _resolvedTickets = signal<TicketDto[]>([]);
  private readonly _summary = signal({
    totalPending: 0,
    urgentPending: 0,
    mediumPending: 0,
    normalPending: 0
  });
  private readonly _priorityFilter = signal<QueuePriorityFilter>('ALL');
  private readonly _loading = signal(false);
  private readonly _busyTicketId = signal<string | null>(null);
  private readonly _lastSyncedAt = signal<Date | null>(null);
  private readonly _error = signal<string | null>(null);

  readonly queue = this._queue.asReadonly();
  readonly myActiveTickets = this._myActiveTickets.asReadonly();
  readonly resolvedTickets = this._resolvedTickets.asReadonly();
  readonly summary = this._summary.asReadonly();
  readonly priorityFilter = this._priorityFilter.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly busyTicketId = this._busyTicketId.asReadonly();
  readonly lastSyncedAt = this._lastSyncedAt.asReadonly();
  readonly error = this._error.asReadonly();

  readonly activeTicket = computed(() => this._myActiveTickets()[0] ?? null);
  readonly hasActiveTicket = computed(() => this._myActiveTickets().length > 0);

  // Strict FIFO order preserved from API; local filter for instant UI responsiveness
  readonly filteredQueue = computed(() => {
    const filter = this._priorityFilter();
    const list = this._queue();
    if (filter === 'ALL') return list;
    return list.filter((t) => t.priority === filter);
  });

  setPriorityFilter(filter: QueuePriorityFilter): void {
    this._priorityFilter.set(filter);
  }

  async refreshQueue(showInitialLoader = false): Promise<void> {
    if (showInitialLoader) {
      this._loading.set(true);
    }

    try {
      const res = await firstValueFrom(
        this.http.get<ApiSuccessEnvelope<QueueApiData>>('/tickets/queue')
      );
      const nextIds = new Set(res.data.queue.map((t) => t._id));
      if (this.hasInitialSync) {
        const hasNewTicket = res.data.queue.some((t) => !this.knownPendingIds.has(t._id));
        if (hasNewTicket) {
          this.sound.playNewTicketChime();
        }
      }
      this.knownPendingIds = nextIds;
      this.hasInitialSync = true;

      this._queue.set(res.data.queue);
      this._myActiveTickets.set(res.data.myActiveTickets);
      this._summary.set(res.data.summary);
      this._lastSyncedAt.set(new Date());
      this._error.set(null);
    } catch {
      this._error.set('Connection interrupted. Retrying live queue sync...');
    } finally {
      if (showInitialLoader) {
        this._loading.set(false);
      }
    }
  }

  async loadResolvedHistory(): Promise<void> {
    const res = await firstValueFrom(
      this.http.get<ApiSuccessEnvelope<{ tickets: TicketDto[] }>>('/tickets/resolved')
    );
    this._resolvedTickets.set(res.data.tickets);
  }

  async claimTicket(ticket: TicketDto): Promise<void> {
    if (this._busyTicketId()) return;
    this._busyTicketId.set(ticket._id);

    const prevQueue = this._queue();
    // Optimistically remove from visible queue
    this._queue.update((list) => list.filter((t) => t._id !== ticket._id));

    try {
      const res = await firstValueFrom(
        this.http.post<ApiSuccessEnvelope<{ ticket: TicketDto }>>(
          `/tickets/${ticket._id}/take`,
          {}
        )
      );
      this._myActiveTickets.update((active) => [res.data.ticket, ...active]);
      this.toast.success(`Claimed #${ticket.ticketNumber} — Head to ${ticket.emplacement}`);
      await this.refreshQueue(false);
    } catch (err) {
      // Rollback optimistic update on 409 or network error
      this._queue.set(prevQueue);
      if (err instanceof HttpErrorResponse) {
        const apiErr = err.error as ApiErrorEnvelope | undefined;
        if (err.status === 409 && apiErr?.error?.code === 'TICKET_ALREADY_TAKEN') {
          this.toast.warning(apiErr.error.message);
          await this.refreshQueue(false);
          return;
        }
        this.toast.error(apiErr?.error?.message ?? 'Could not claim ticket.');
      } else {
        this.toast.error('Network error while claiming ticket.');
      }
    } finally {
      this._busyTicketId.set(null);
    }
  }

  async startFixing(ticketId: string): Promise<void> {
    if (this._busyTicketId()) return;
    this._busyTicketId.set(ticketId);

    try {
      await firstValueFrom(this.http.post(`/tickets/${ticketId}/start-fix`, {}));
      this.toast.info('Status updated to En cours de fix!');
      await this.refreshQueue(false);
    } catch (err) {
      this.surfaceApiError(err, 'Failed to update status.');
    } finally {
      this._busyTicketId.set(null);
    }
  }

  async releaseTicket(ticketId: string, reason?: string): Promise<void> {
    if (this._busyTicketId()) return;
    this._busyTicketId.set(ticketId);

    try {
      await firstValueFrom(
        this.http.post(`/tickets/${ticketId}/release`, reason ? { reason } : {})
      );
      this.toast.info('Ticket released back to the FIFO queue.');
      await this.refreshQueue(false);
    } catch (err) {
      this.surfaceApiError(err, 'Failed to release ticket.');
    } finally {
      this._busyTicketId.set(null);
    }
  }

  async finishTicket(ticketId: string, resolutionNote?: string): Promise<void> {
    if (this._busyTicketId()) return;
    this._busyTicketId.set(ticketId);

    try {
      await firstValueFrom(
        this.http.post(
          `/tickets/${ticketId}/finish`,
          resolutionNote ? { resolutionNote } : {}
        )
      );
      this.toast.success('Ticket marked Finished! Ready for the next team.');
      await this.refreshQueue(false);
    } catch (err) {
      this.surfaceApiError(err, 'Failed to finish ticket.');
    } finally {
      this._busyTicketId.set(null);
    }
  }

  private surfaceApiError(err: unknown, fallback: string): void {
    if (err instanceof HttpErrorResponse) {
      const apiErr = err.error as ApiErrorEnvelope | undefined;
      this.toast.error(apiErr?.error?.message ?? fallback);
    } else {
      this.toast.error(fallback);
    }
  }
}
