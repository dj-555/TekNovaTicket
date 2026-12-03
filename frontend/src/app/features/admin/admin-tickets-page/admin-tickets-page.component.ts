import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { LucideAngularModule, RotateCcw } from 'lucide-angular';
import { EmplacementTagComponent } from '../../../shared/ui/emplacement-tag/emplacement-tag.component';
import { EmptyStateComponent } from '../../../shared/ui/empty-state/empty-state.component';
import { MentorBadgeComponent } from '../../../shared/ui/mentor-badge/mentor-badge.component';
import { PriorityBadgeComponent } from '../../../shared/ui/priority-badge/priority-badge.component';
import { StatusBadgeComponent } from '../../../shared/ui/status-badge/status-badge.component';
import { AdminStore } from '../admin.store';

@Component({
  selector: 'app-admin-tickets-page',
  standalone: true,
  imports: [
    DatePipe,
    LucideAngularModule,
    PriorityBadgeComponent,
    StatusBadgeComponent,
    MentorBadgeComponent,
    EmplacementTagComponent,
    EmptyStateComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="header-row">
      <h1 class="page-h1">Global Ticket Inspector</h1>
      <button type="button" class="tn-btn tn-btn-ghost" (click)="store.loadAllTickets()">
        Refresh
      </button>
    </div>

    <div class="cards-stack">
      @for (t of store.tickets(); track t._id) {
        <article class="tn-card t-card">
          <div class="t-top">
            <div class="t-ids">
              <span class="mono-num num">#{{ t.ticketNumber }}</span>
              <app-priority-badge [priority]="t.priority" />
              <app-status-badge [status]="t.status" />
              <strong>{{ t.teamSnapshot.displayName }}</strong>
            </div>
            <span class="t-date">{{ t.createdAt | date:'shortTime' }}</span>
          </div>

          <app-emplacement-tag [location]="t.emplacement" />
          <div class="note-callout">
            <span class="note-label">ISSUE / NOTE</span>
            <p class="t-note">{{ t.note }}</p>
          </div>

          @if (t.takenBySnapshot) {
            <div class="t-footer">
              <app-mentor-badge [name]="t.takenBySnapshot.displayName" />
              @if (t.status === 'TAKEN' || t.status === 'IN_PROGRESS') {
                <button
                  type="button"
                  class="tn-btn tn-btn-danger"
                  (click)="store.forceReleaseTicket(t._id)"
                >
                  <lucide-icon [img]="RotateIcon" [size]="16" />
                  <span>Force Release</span>
                </button>
              }
            </div>
          }
        </article>
      } @empty {
        <app-empty-state title="No tickets yet" description="Tickets submitted during the night will appear here." />
      }
    </div>
  `,
  styles: [`
    .header-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; }
    .page-h1 { margin: 0; font-size: 1.35rem; }
    .cards-stack { display: flex; flex-direction: column; gap: 0.85rem; }
    .t-card { display: flex; flex-direction: column; gap: 0.6rem; }
    .t-top { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
    .t-ids { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
    .num { font-weight: 700; }
    .t-date { font-size: 0.8rem; color: var(--tn-text-muted); }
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
    .t-note { margin: 0; color: var(--tn-text-primary); font-size: 0.95rem; white-space: pre-line; }
    .t-footer { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem; }
  `]
})
export class AdminTicketsPageComponent implements OnInit {
  readonly RotateIcon = RotateCcw;
  readonly store = inject(AdminStore);

  ngOnInit(): void {
    void this.store.loadAllTickets();
  }
}
