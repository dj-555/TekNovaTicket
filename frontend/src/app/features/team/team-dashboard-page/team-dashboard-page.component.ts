import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideAngularModule, Pencil, Send, Trash2, UserCheck, Wrench } from 'lucide-angular';
import { environment } from '../../../../environments/environment';
import { AuthStore } from '../../../core/auth/auth.store';
import type { TicketDto, TicketPriority } from '../../../core/models/domain.models';
import { createVisibilityAwarePoller } from '../../../core/polling/visibility-poller';
import { ElapsedTimerComponent } from '../../../shared/ui/elapsed-timer/elapsed-timer.component';
import { EmplacementTagComponent } from '../../../shared/ui/emplacement-tag/emplacement-tag.component';
import { EmptyStateComponent } from '../../../shared/ui/empty-state/empty-state.component';
import { MentorBadgeComponent } from '../../../shared/ui/mentor-badge/mentor-badge.component';
import { PriorityBadgeComponent } from '../../../shared/ui/priority-badge/priority-badge.component';
import { SkeletonCardComponent } from '../../../shared/ui/skeleton-card/skeleton-card.component';
import { StatusBadgeComponent } from '../../../shared/ui/status-badge/status-badge.component';
import { TeamTicketStore } from '../team-ticket.store';

@Component({
  selector: 'app-team-dashboard-page',
  standalone: true,
  imports: [
    DatePipe,
    ReactiveFormsModule,
    LucideAngularModule,
    PriorityBadgeComponent,
    StatusBadgeComponent,
    MentorBadgeComponent,
    ElapsedTimerComponent,
    EmplacementTagComponent,
    EmptyStateComponent,
    SkeletonCardComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="team-grid">
      <!-- Left Column: New Ticket Form & Active Trackers -->
      <section class="col-left">
        <div class="tn-card">
          <h1 class="section-h1">Reserve Tech Support</h1>
          <p class="section-sub">
            Tell mentors your urgency, exact room/table emplacement, and technical blocker.
          </p>

          @if (!store.canCreateTicket()) {
            <div class="cap-notice">
              You have reached the active limit of 2 open tickets. Wait for a mentor to resolve one or cancel a pending ticket below.
            </div>
          } @else {
            <form [formGroup]="createForm" (ngSubmit)="onCreateSubmit()" class="ticket-form">
              <div>
                <span class="tn-label">Urgency / Priority</span>
                <div class="prio-grid" role="radiogroup" aria-label="Ticket Priority">
                  @for (opt of priorityOptions; track opt.value) {
                    <button
                      type="button"
                      class="prio-choice"
                      [class.selected]="createForm.controls.priority.value === opt.value"
                      [class]="'prio-choice ' + (createForm.controls.priority.value === opt.value ? 'sel-' + opt.value.toLowerCase() : '')"
                      (click)="createForm.controls.priority.setValue(opt.value)"
                    >
                      <strong>{{ opt.label }}</strong>
                      <small>{{ opt.hint }}</small>
                    </button>
                  }
                </div>
              </div>

              <div>
                <label for="emplacement" class="tn-label">Physical Emplacement (Room / Floor / Table)</label>
                <input
                  id="emplacement"
                  type="text"
                  formControlName="emplacement"
                  class="tn-input"
                  placeholder="e.g. Building B · Floor 2 · Room B204 · Table 14"
                />
              </div>

              <div>
                <label for="note" class="tn-label">Technical Problem Note</label>
                <textarea
                  id="note"
                  rows="4"
                  formControlName="note"
                  class="tn-textarea"
                  placeholder="Describe stack, error message, and what you already tried (min 3 chars)..."
                ></textarea>
              </div>

              <button
                type="submit"
                class="tn-btn tn-btn-primary submit-btn"
                [disabled]="createForm.invalid || store.submitting()"
              >
                <lucide-icon [img]="SendIcon" [size]="18" />
                <span>{{ store.submitting() ? 'Submitting Ticket...' : 'Request Tech Support' }}</span>
              </button>
            </form>
          }
        </div>

        <h2 class="sub-h2">Live Active Tickets ({{ store.activeTickets().length }}/2)</h2>

        @if (store.loading() && store.tickets().length === 0) {
          <app-skeleton-card />
        } @else {
          <div class="cards-stack">
            @for (ticket of store.activeTickets(); track ticket._id) {
              <article class="tn-card active-card">
                <div class="card-top">
                  <div class="id-row">
                    <span class="mono-num num">#{{ ticket.ticketNumber }}</span>
                    <app-priority-badge [priority]="ticket.priority" />
                    <app-status-badge [status]="ticket.status" />
                  </div>
                  <app-elapsed-timer [since]="ticket.createdAt" suffix="elapsed" />
                </div>

                @if (ticket.status === 'PENDING' && ticket.queuePosition) {
                  <div class="queue-pos-banner">
                    Queue Position: <strong class="mono-num">#{{ ticket.queuePosition }}</strong> in chronological FIFO line
                  </div>
                }

                @if (ticket.status === 'TAKEN' && ticket.takenBySnapshot) {
                  <div class="mentor-banner">
                    <app-mentor-badge [name]="ticket.takenBySnapshot.displayName" />
                    <span>is <strong>coming to help</strong> at your table!</span>
                  </div>
                }

                @if (ticket.status === 'IN_PROGRESS' && ticket.takenBySnapshot) {
                  <div class="progress-banner">
                    <lucide-icon [img]="WrenchIcon" [size]="18" />
                    <app-mentor-badge [name]="ticket.takenBySnapshot.displayName" />
                    <span>is at your table — <strong>Assistance in progress</strong></span>
                  </div>
                }

                <app-emplacement-tag [location]="ticket.emplacement" />

                @if (editingId() === ticket._id) {
                  <form [formGroup]="editForm" (ngSubmit)="saveEdit(ticket._id)" class="edit-box">
                    <input formControlName="emplacement" class="tn-input" placeholder="Emplacement" />
                    <textarea formControlName="note" rows="3" class="tn-textarea" placeholder="Problem note"></textarea>
                    <div class="edit-actions">
                      <button type="submit" class="tn-btn tn-btn-primary" [disabled]="editForm.invalid || store.mutatingId() === ticket._id">
                        Save Changes
                      </button>
                      <button type="button" class="tn-btn tn-btn-ghost" (click)="editingId.set(null)">
                        Cancel
                      </button>
                    </div>
                  </form>
                } @else {
                  <div class="note-callout">
                    <span class="note-label">ISSUE / NOTE</span>
                    <p class="note">{{ ticket.note }}</p>
                  </div>
                }

                @if (ticket.status === 'PENDING' && editingId() !== ticket._id) {
                  <div class="pending-actions">
                    <button
                      type="button"
                      class="tn-btn tn-btn-ghost"
                      [disabled]="store.mutatingId() === ticket._id"
                      (click)="startEdit(ticket)"
                    >
                      <lucide-icon [img]="PencilIcon" [size]="16" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      class="tn-btn tn-btn-danger"
                      [disabled]="store.mutatingId() === ticket._id"
                      (click)="store.cancelTicket(ticket._id)"
                    >
                      <lucide-icon [img]="TrashIcon" [size]="16" />
                      <span>Cancel Ticket</span>
                    </button>
                  </div>
                }
              </article>
            } @empty {
              <app-empty-state
                title="No active tickets"
                description="Submit a ticket whenever your team hits a technical blocker."
              />
            }
          </div>
        }
      </section>

      <!-- Right Column: Resolved & Canceled History -->
      <section class="col-right">
        <h2 class="sub-h2" style="margin-top: 0;">Tonight's Ticket History</h2>
        <div class="cards-stack">
          @for (ticket of store.historyTickets(); track ticket._id) {
            <article class="tn-card history-card">
              <div class="card-top">
                <div class="id-row">
                  <span class="mono-num num">#{{ ticket.ticketNumber }}</span>
                  <app-priority-badge [priority]="ticket.priority" />
                  <app-status-badge [status]="ticket.status" />
                  @if (ticket.takenBySnapshot) {
                    <app-mentor-badge [name]="ticket.takenBySnapshot.displayName" prefix="Assisted by" />
                  }
                </div>
                <span class="time-meta">{{ ticket.updatedAt | date:'shortTime' }}</span>
              </div>
              <div class="note-callout">
                <span class="note-label">ISSUE / NOTE</span>
                <p class="note">{{ ticket.note }}</p>
              </div>
              @if (ticket.resolutionNote) {
                <div class="res-note">
                  <strong>Resolution:</strong> {{ ticket.resolutionNote }}
                </div>
              }
            </article>
          } @empty {
            <app-empty-state
              title="No completed tickets yet"
              description="Finished and canceled requests will be archived here."
            />
          }
        </div>
      </section>
    </div>
  `,
  styles: [`
    .team-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 1.5rem;
    }
    @media (min-width: 960px) {
      .team-grid { grid-template-columns: 1.15fr 0.85fr; align-items: start; }
    }
    .section-h1 { margin: 0 0 0.25rem; font-size: 1.35rem; }
    .section-sub { margin: 0 0 1rem; color: var(--tn-text-muted); font-size: 0.9rem; }
    .sub-h2 { margin: 1.5rem 0 0.75rem; font-size: 1.1rem; }

    .cap-notice {
      padding: 0.85rem;
      border-radius: 10px;
      background: var(--tn-medium-bg);
      border: 1px solid var(--tn-medium-accent);
      color: var(--tn-medium-text);
      font-size: 0.9rem;
    }
    .ticket-form { display: flex; flex-direction: column; gap: 1rem; }
    .prio-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 0.5rem;
    }
    .prio-choice {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      padding: 0.6rem 0.7rem;
      border-radius: 10px;
      background: var(--tn-bg-input);
      border: 1px solid var(--tn-border-strong);
      color: var(--tn-text-secondary);
      text-align: left;
      min-height: 58px;
    }
    .prio-choice small { font-size: 0.72rem; color: var(--tn-text-muted); }
    .sel-urgent { border-color: var(--tn-urgent-accent); background: var(--tn-urgent-bg); color: var(--tn-urgent-text); }
    .sel-medium { border-color: var(--tn-medium-accent); background: var(--tn-medium-bg); color: var(--tn-medium-text); }
    .sel-normal { border-color: var(--tn-normal-accent); background: var(--tn-normal-bg); color: var(--tn-normal-text); }

    .submit-btn { width: 100%; min-height: 48px; }
    .cards-stack { display: flex; flex-direction: column; gap: 0.875rem; }
    .active-card, .history-card { display: flex; flex-direction: column; gap: 0.65rem; }
    .card-top { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
    .id-row { display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; }
    .num { font-weight: 700; }

    .queue-pos-banner {
      padding: 0.55rem 0.75rem;
      border-radius: 8px;
      background: var(--tn-status-pending-bg);
      border: 1px solid var(--tn-status-pending-border);
      color: var(--tn-status-pending-text);
      font-size: 0.875rem;
    }
    .mentor-banner {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
      padding: 0.65rem 0.8rem;
      border-radius: 10px;
      background: var(--tn-status-taken-bg);
      border: 1px solid var(--tn-status-taken-border);
      color: var(--tn-status-taken-text);
      font-size: 0.9rem;
    }
    .progress-banner {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
      padding: 0.65rem 0.8rem;
      border-radius: 10px;
      background: var(--tn-status-progress-bg);
      border: 1px solid var(--tn-status-progress-border);
      color: var(--tn-status-progress-text);
      font-size: 0.9rem;
    }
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
    .note { margin: 0; color: var(--tn-text-primary); font-size: 0.96rem; white-space: pre-line; }
    .pending-actions { display: flex; gap: 0.6rem; flex-wrap: wrap; }
    .edit-box { display: flex; flex-direction: column; gap: 0.6rem; }
    .edit-actions { display: flex; gap: 0.5rem; }
    .time-meta { font-size: 0.8rem; color: var(--tn-text-muted); }
    .mentor-credit { font-size: 0.82rem; color: var(--tn-text-muted); }
    .res-note {
      padding: 0.55rem 0.7rem;
      border-radius: 8px;
      background: var(--tn-normal-bg);
      color: var(--tn-normal-text);
      font-size: 0.85rem;
    }
  `]
})
export class TeamDashboardPageComponent implements OnInit {
  readonly SendIcon = Send;
  readonly PencilIcon = Pencil;
  readonly TrashIcon = Trash2;
  readonly UserCheckIcon = UserCheck;
  readonly WrenchIcon = Wrench;

  readonly store = inject(TeamTicketStore);
  private readonly auth = inject(AuthStore);
  private readonly fb = inject(FormBuilder);

  readonly editingId = signal<string | null>(null);

  readonly priorityOptions: Array<{ value: TicketPriority; label: string; hint: string }> = [
    { value: 'NORMAL', label: 'Normal', hint: 'Guidance / bug' },
    { value: 'MEDIUM', label: 'Medium', hint: 'Feature blocked' },
    { value: 'URGENT', label: 'Urgent', hint: 'Build / deploy down' }
  ];

  readonly createForm = this.fb.nonNullable.group({
    priority: ['NORMAL' as TicketPriority, [Validators.required]],
    emplacement: [
      this.auth.user()?.teamProfile?.defaultEmplacement ?? '',
      [Validators.required, Validators.minLength(3), Validators.maxLength(120)]
    ],
    note: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(1000)]]
  });

  readonly editForm = this.fb.nonNullable.group({
    emplacement: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(120)]],
    note: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(1000)]]
  });

  constructor() {
    createVisibilityAwarePoller(
      () => this.store.loadTickets(false),
      environment.teamPollIntervalMs
    );
  }

  ngOnInit(): void {
    void this.store.loadTickets(true);
  }

  async onCreateSubmit(): Promise<void> {
    if (this.createForm.invalid) return;
    const ok = await this.store.createTicket(this.createForm.getRawValue());
    if (ok) {
      this.createForm.patchValue({ note: '', priority: 'NORMAL' });
    }
  }

  startEdit(ticket: TicketDto): void {
    this.editingId.set(ticket._id);
    this.editForm.setValue({
      emplacement: ticket.emplacement,
      note: ticket.note
    });
  }

  async saveEdit(ticketId: string): Promise<void> {
    if (this.editForm.invalid) return;
    const ok = await this.store.updatePendingTicket(ticketId, this.editForm.getRawValue());
    if (ok) {
      this.editingId.set(null);
    }
  }
}
