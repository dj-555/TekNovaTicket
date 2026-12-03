import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LucideAngularModule, UserCheck } from 'lucide-angular';

@Component({
  selector: 'app-mentor-badge',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="mentor-badge">
      <lucide-icon [img]="UserCheckIcon" [size]="13" [strokeWidth]="2.2" aria-hidden="true" />
      <span>{{ prefix() ? prefix() + ' ' : '' }}<strong>{{ name() }}</strong></span>
    </span>
  `,
  styles: [`
    .mentor-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      padding: 0.25rem 0.65rem;
      border-radius: 9999px;
      font-size: 0.78rem;
      color: #E0E7FF;
      background: rgba(99, 102, 241, 0.22);
      border: 1px solid rgba(129, 140, 248, 0.6);
    }
    strong {
      color: #FFFFFF;
      font-weight: 700;
    }
  `]
})
export class MentorBadgeComponent {
  readonly UserCheckIcon = UserCheck;
  readonly name = input.required<string>();
  readonly prefix = input<string>('Mentor:');
}
