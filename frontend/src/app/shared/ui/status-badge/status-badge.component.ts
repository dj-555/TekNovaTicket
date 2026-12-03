import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CircleCheck, CircleX, Clock, LucideAngularModule, Navigation, Wrench } from 'lucide-angular';
import type { TicketStatus } from '../../../core/models/domain.models';

@Component({
  selector: 'app-status-badge',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="status-badge mono-num" [class]="cssClass()">
      <lucide-icon [img]="icon()" [size]="14" [strokeWidth]="2" aria-hidden="true" />
      <span>{{ label() }}</span>
    </span>
  `,
  styles: [`
    .status-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      padding: 0.25rem 0.625rem;
      border-radius: 9999px;
      font-size: 0.75rem;
      font-weight: 600;
      border: 1px solid transparent;
    }
    .st-pending {
      color: var(--tn-status-pending-text);
      background: var(--tn-status-pending-bg);
      border-color: var(--tn-status-pending-border);
    }
    .st-taken {
      color: var(--tn-status-taken-text);
      background: var(--tn-status-taken-bg);
      border-color: var(--tn-status-taken-border);
    }
    .st-in_progress {
      color: var(--tn-status-progress-text);
      background: var(--tn-status-progress-bg);
      border-color: var(--tn-status-progress-border);
    }
    .st-finished {
      color: var(--tn-status-finished-text);
      background: var(--tn-status-finished-bg);
      border-color: var(--tn-status-finished-border);
    }
    .st-canceled {
      color: var(--tn-status-canceled-text);
      background: var(--tn-status-canceled-bg);
      border-color: var(--tn-status-canceled-border);
    }
  `]
})
export class StatusBadgeComponent {
  readonly status = input.required<TicketStatus>();

  readonly icon = computed(() => {
    switch (this.status()) {
      case 'PENDING':
        return Clock;
      case 'TAKEN':
        return Navigation;
      case 'IN_PROGRESS':
        return Wrench;
      case 'FINISHED':
        return CircleCheck;
      case 'CANCELED':
        return CircleX;
    }
  });

  readonly label = computed(() => {
    switch (this.status()) {
      case 'PENDING':
        return 'Pending';
      case 'TAKEN':
        return 'Coming to help';
      case 'IN_PROGRESS':
        return 'En cours de fix';
      case 'FINISHED':
        return 'Fixed';
      case 'CANCELED':
        return 'Canceled';
    }
  });

  readonly cssClass = computed(() => `st-${this.status().toLowerCase()}`);
}
