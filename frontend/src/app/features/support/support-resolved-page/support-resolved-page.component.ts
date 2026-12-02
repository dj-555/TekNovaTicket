import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { EmplacementTagComponent } from '../../../shared/ui/emplacement-tag/emplacement-tag.component';
import { EmptyStateComponent } from '../../../shared/ui/empty-state/empty-state.component';
import { PriorityBadgeComponent } from '../../../shared/ui/priority-badge/priority-badge.component';
import { StatusBadgeComponent } from '../../../shared/ui/status-badge/status-badge.component';
import { QueueStore } from '../support.store';

@Component({
  selector: 'app-support-resolved-page',
  standalone: true,
  imports: [
    DatePipe,
    PriorityBadgeComponent,
    StatusBadgeComponent,
    EmplacementTagComponent,
    EmptyStateComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-h1">Your Resolved Interventions</h1>

    <div class="cards-stack">
      @for (ticket of store.resolvedTickets(); track ticket._id) {
        <article class="tn-card resolved-card">
          <div class="row-top">
            <div class="left-group">
              <span class="mono-num num">#{{ ticket.ticketNumber }}</span>
              <app-priority-badge [priority]="ticket.priority" />
              <app-status-badge [status]="ticket.status" />
            </div>
            @if (ticket.finishedAt) {
              <span class="time">{{ ticket.finishedAt | date:'shortTime' }}</span>
            }
          </div>
          <div class="team-name">{{ ticket.teamSnapshot.displayName }}</div>
          <app-emplacement-tag [location]="ticket.emplacement" />
          <p class="note">{{ ticket.note }}</p>
          @if (ticket.resolutionNote) {
            <div class="res-note">
              <strong>Resolution:</strong> {{ ticket.resolutionNote }}
            </div>
          }
        </article>
      } @empty {
        <app-empty-state
          title="No finished interventions yet"
          description="Tickets you resolve tonight will appear here."
        />
      }
    </div>
  `,
  styles: [`
    .page-h1 { margin: 0 0 1rem; font-size: 1.35rem; }
    .cards-stack { display: flex; flex-direction: column; gap: 0.875rem; }
    .resolved-card { display: flex; flex-direction: column; gap: 0.6rem; }
    .row-top { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
    .left-group { display: flex; align-items: center; gap: 0.5rem; }
    .num { font-weight: 700; }
    .time { font-size: 0.8rem; color: var(--tn-text-muted); }
    .team-name { font-weight: 700; }
    .note { margin: 0; color: var(--tn-text-secondary); font-size: 0.925rem; }
    .res-note {
      padding: 0.6rem 0.75rem;
      border-radius: 8px;
      background: var(--tn-normal-bg);
      color: var(--tn-normal-text);
      font-size: 0.875rem;
    }
  `]
})
export class SupportResolvedPageComponent implements OnInit {
  readonly store = inject(QueueStore);

  ngOnInit(): void {
    void this.store.loadResolvedHistory();
  }
}
