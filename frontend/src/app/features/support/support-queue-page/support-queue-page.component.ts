import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CircleCheck, Hand, LucideAngularModule, RotateCcw, Wrench } from 'lucide-angular';
import { environment } from '../../../../environments/environment';
import { createVisibilityAwarePoller } from '../../../core/polling/visibility-poller';
import { ElapsedTimerComponent } from '../../../shared/ui/elapsed-timer/elapsed-timer.component';
import { EmplacementTagComponent } from '../../../shared/ui/emplacement-tag/emplacement-tag.component';
import { EmptyStateComponent } from '../../../shared/ui/empty-state/empty-state.component';
import { PriorityBadgeComponent } from '../../../shared/ui/priority-badge/priority-badge.component';
import { SkeletonCardComponent } from '../../../shared/ui/skeleton-card/skeleton-card.component';
import { StatusBadgeComponent } from '../../../shared/ui/status-badge/status-badge.component';
import { type QueuePriorityFilter, QueueStore } from '../support.store';

@Component({
  selector: 'app-support-queue-page',
  standalone: true,
  imports: [
    FormsModule,
    LucideAngularModule,
    PriorityBadgeComponent,
    StatusBadgeComponent,
    ElapsedTimerComponent,
    EmplacementTagComponent,
    EmptyStateComponent,
    SkeletonCardComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Sticky Active Intervention Card -->
    @if (store.activeTicket(); as active) {
      <section class="active-banner" aria-label="My Active Intervention">
        <div class="active-header">
          <div class="active-id-row">
            <span class="ticket-num mono-num">#{{ active.ticketNumber }}</span>
            <app-priority-badge [priority]="active.priority" />
            <app-status-badge [status]="active.status" />
          </div>
          @if (active.takenAt) {
            <app-elapsed-timer [since]="active.takenAt" suffix="at table" />
          }
        </div>

        <h2 class="team-name">{{ active.teamSnapshot.displayName }}</h2>
        <app-emplacement-tag [location]="active.emplacement" [prominent]="true" />
        <div class="note-callout">
          <span class="note-label">ISSUE / NOTE</span>
          <p class="ticket-note">{{ active.note }}</p>
        </div>

        @if (active.status === 'IN_PROGRESS') {
          <div class="resolution-row">
            <input
              type="text"
              class="tn-input"
              [(ngModel)]="resolutionNote"
              placeholder="Optional resolution note (e.g. Fixed CORS config)"
              maxlength="500"
            />
          </div>
        }

        <div class="active-actions">
          @if (active.status === 'TAKEN') {
            <button
              type="button"
              class="tn-btn tn-btn-primary action-lg"
              [disabled]="store.busyTicketId() === active._id"
              (click)="store.startFixing(active._id)"
            >
              <lucide-icon [img]="WrenchIcon" [size]="19" />
              <span>{{ store.busyTicketId() === active._id ? 'Updating...' : 'Arrived — Start Assistance' }}</span>
            </button>
          } @else {
            <button
              type="button"
              class="tn-btn tn-btn-success action-lg"
              [disabled]="store.busyTicketId() === active._id"
              (click)="onFinish(active._id)"
            >
              <lucide-icon [img]="CircleCheckIcon" [size]="20" />
              <span>{{ store.busyTicketId() === active._id ? 'Completing...' : 'Mark Fixed' }}</span>
            </button>
          }

          <button
            type="button"
            class="tn-btn tn-btn-ghost action-lg"
            [disabled]="store.busyTicketId() === active._id"
            (click)="store.releaseTicket(active._id)"
          >
            <lucide-icon [img]="RotateCcwIcon" [size]="18" />
            <span>Release to Queue</span>
          </button>
        </div>
      </section>
    }

    <!-- Filter Bar -->
    <section class="filter-section">
      <div class="filter-pills" role="tablist" aria-label="Filter queue by priority">
        @for (pill of filterPills(); track pill.value) {
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="store.priorityFilter() === pill.value"
            class="filter-pill"
            [class.selected]="store.priorityFilter() === pill.value"
            (click)="store.setPriorityFilter(pill.value)"
          >
            {{ pill.label }}
          </button>
        }
      </div>
      <p class="fifo-hint">
        Ordered strictly chronologically (<strong>oldest waiting first · FIFO</strong>)
      </p>
    </section>

    <!-- Live FIFO Queue -->
    @if (store.error()) {
      <div class="warn-strip" role="status">{{ store.error() }}</div>
    }

    @if (store.loading() && store.queue().length === 0) {
      <div class="cards-stack">
        <app-skeleton-card />
        <app-skeleton-card />
        <app-skeleton-card />
      </div>
    } @else {
      <div class="cards-stack">
        @for (ticket of store.filteredQueue(); track ticket._id) {
          <article class="tn-card queue-card" [class]="'border-' + ticket.priority.toLowerCase()">
            <div class="card-top">
              <div class="card-id-group">
                <span class="ticket-num mono-num">#{{ ticket.ticketNumber }}</span>
                <app-priority-badge [priority]="ticket.priority" />
                @if (ticket.releaseCount > 0) {
                  <span class="released-chip">Released ×{{ ticket.releaseCount }}</span>
                }
              </div>
              <app-elapsed-timer [since]="ticket.createdAt" suffix="waiting" />
            </div>

            <div class="team-title">{{ ticket.teamSnapshot.displayName }}</div>
            <app-emplacement-tag [location]="ticket.emplacement" />
            <div class="note-callout">
              <span class="note-label">ISSUE / NOTE</span>
              <p class="ticket-note">{{ ticket.note }}</p>
            </div>

            <button
              type="button"
              class="tn-btn tn-btn-primary claim-btn"
              [disabled]="store.hasActiveTicket() || store.busyTicketId() === ticket._id"
              (click)="store.claimTicket(ticket)"
            >
              <lucide-icon [img]="HandIcon" [size]="18" />
              @if (store.busyTicketId() === ticket._id) {
                <span>Claiming...</span>
              } @else if (store.hasActiveTicket()) {
                <span>Finish or release active ticket first</span>
              } @else {
                <span>Claim Ticket #{{ ticket.ticketNumber }}</span>
              }
            </button>
          </article>
        } @empty {
          <app-empty-state
            title="Queue is clear!"
            description="No teams are waiting in this view right now."
          />
        }
      </div>
    }
  `,
  styles: [`
    .active-banner {
      background: var(--tn-bg-elevated);
      border: 2px solid var(--tn-accent-indigo);
      border-radius: 16px;
      padding: 1.25rem;
      margin-bottom: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      box-shadow: 0 12px 32px rgba(99, 102, 241, 0.22);
    }
    .active-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .active-id-row { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
    .active-pill {
      font-size: 0.7rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      padding: 0.2rem 0.55rem;
      border-radius: 6px;
      background: rgba(99, 102, 241, 0.28);
      color: #E0E7FF;
    }
    .team-name { margin: 0; font-size: 1.15rem; }
    .active-actions {
      display: grid;
      grid-template-columns: 1fr;
      gap: 0.65rem;
    }
    @media (min-width: 520px) {
      .active-actions { grid-template-columns: 1.4fr 1fr; }
    }
    .action-lg { min-height: 48px; }

    .filter-section { margin-bottom: 1rem; }
    .filter-pills {
      display: flex;
      gap: 0.5rem;
      overflow-x: auto;
      padding-bottom: 0.25rem;
    }
    .filter-pill {
      min-height: 44px;
      padding: 0.5rem 0.9rem;
      border-radius: 9999px;
      border: 1px solid var(--tn-border-strong);
      background: var(--tn-bg-surface);
      color: var(--tn-text-secondary);
      font-weight: 600;
      font-size: 0.875rem;
      white-space: nowrap;
    }
    .filter-pill.selected {
      background: var(--tn-primary);
      border-color: var(--tn-primary);
      color: var(--tn-primary-ink);
    }
    .fifo-hint {
      margin: 0.45rem 0 0;
      font-size: 0.8rem;
      color: var(--tn-text-muted);
    }

    .warn-strip {
      padding: 0.65rem 0.85rem;
      border-radius: 10px;
      background: var(--tn-medium-bg);
      border: 1px solid var(--tn-medium-accent);
      color: var(--tn-medium-text);
      font-size: 0.875rem;
      margin-bottom: 0.85rem;
    }
    .cards-stack { display: flex; flex-direction: column; gap: 0.875rem; }
    .queue-card {
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
      border-left-width: 4px;
    }
    .border-urgent { border-left-color: var(--tn-urgent-accent); }
    .border-medium { border-left-color: var(--tn-medium-accent); }
    .border-normal { border-left-color: var(--tn-normal-accent); }

    .card-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .card-id-group { display: flex; align-items: center; gap: 0.5rem; }
    .ticket-num { font-size: 1rem; font-weight: 700; color: var(--tn-text-primary); }
    .released-chip {
      font-size: 0.72rem;
      font-weight: 600;
      padding: 0.15rem 0.45rem;
      border-radius: 6px;
      background: rgba(245, 158, 11, 0.16);
      color: var(--tn-medium-text);
    }
    .team-title { font-weight: 700; font-size: 1.025rem; }
    .note-callout {
      padding: 0.65rem 0.85rem;
      border-radius: 10px;
      background: rgba(15, 23, 42, 0.85);
      border: 1px solid var(--tn-border-subtle);
      border-left: 3px solid var(--tn-primary);
    }
    .note-label {
      display: block;
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: var(--tn-text-muted);
      margin-bottom: 0.25rem;
    }
    .ticket-note { margin: 0; color: var(--tn-text-primary); font-size: 0.96rem; white-space: pre-line; }
    .claim-btn { width: 100%; min-height: 48px; margin-top: 0.25rem; }
  `]
})
export class SupportQueuePageComponent implements OnInit {
  readonly CircleCheckIcon = CircleCheck;
  readonly RotateCcwIcon = RotateCcw;
  readonly HandIcon = Hand;
  readonly WrenchIcon = Wrench;

  readonly store = inject(QueueStore);
  resolutionNote = signal('');

  constructor() {
    createVisibilityAwarePoller(
      () => this.store.refreshQueue(false),
      environment.supportPollIntervalMs
    );
  }

  ngOnInit(): void {
    void this.store.refreshQueue(true);
  }

  filterPills(): Array<{ label: string; value: QueuePriorityFilter }> {
    const s = this.store.summary();
    return [
      { label: `All FIFO (${s.totalPending})`, value: 'ALL' },
      { label: `Urgent (${s.urgentPending})`, value: 'URGENT' },
      { label: `Medium (${s.mediumPending})`, value: 'MEDIUM' },
      { label: `Normal (${s.normalPending})`, value: 'NORMAL' }
    ];
  }

  async onFinish(ticketId: string): Promise<void> {
    const note = this.resolutionNote().trim();
    await this.store.finishTicket(ticketId, note || undefined);
    this.resolutionNote.set('');
  }
}
