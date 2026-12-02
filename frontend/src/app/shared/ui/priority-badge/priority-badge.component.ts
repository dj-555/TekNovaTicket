import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Flame, LifeBuoy, LucideAngularModule, Zap } from 'lucide-angular';
import type { TicketPriority } from '../../../core/models/domain.models';

@Component({
  selector: 'app-priority-badge',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="badge mono-num" [class]="cssClass()">
      <lucide-icon [img]="icon()" [size]="14" [strokeWidth]="2.2" aria-hidden="true" />
      <span>{{ priority() }}</span>
    </span>
  `,
  styles: [`
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      padding: 0.25rem 0.625rem;
      border-radius: 9999px;
      font-size: 0.75rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      border: 1px solid transparent;
    }
    .prio-urgent {
      color: var(--tn-urgent-text);
      background: var(--tn-urgent-bg);
      border-color: var(--tn-urgent-accent);
    }
    .prio-medium {
      color: var(--tn-medium-text);
      background: var(--tn-medium-bg);
      border-color: var(--tn-medium-accent);
    }
    .prio-normal {
      color: var(--tn-normal-text);
      background: var(--tn-normal-bg);
      border-color: var(--tn-normal-accent);
    }
  `]
})
export class PriorityBadgeComponent {
  readonly priority = input.required<TicketPriority>();

  readonly icon = computed(() => {
    switch (this.priority()) {
      case 'URGENT':
        return Flame;
      case 'MEDIUM':
        return Zap;
      case 'NORMAL':
        return LifeBuoy;
    }
  });

  readonly cssClass = computed(() => `prio-${this.priority().toLowerCase()}`);
}
