import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CircleCheck, LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="empty-card">
      <div class="icon-wrap">
        <lucide-icon [img]="CircleCheckIcon" [size]="28" />
      </div>
      <h3>{{ title() }}</h3>
      @if (description()) {
        <p>{{ description() }}</p>
      }
    </div>
  `,
  styles: [`
    .empty-card {
      text-align: center;
      padding: 2.5rem 1.25rem;
      border: 1px dashed var(--tn-border-strong);
      border-radius: 14px;
      background: rgba(17, 24, 39, 0.5);
    }
    .icon-wrap {
      width: 52px;
      height: 52px;
      margin: 0 auto 0.875rem;
      border-radius: 9999px;
      background: var(--tn-normal-bg);
      color: var(--tn-normal-text);
      display: grid;
      place-items: center;
    }
    h3 { margin: 0 0 0.35rem; font-size: 1.05rem; }
    p { margin: 0; color: var(--tn-text-muted); font-size: 0.925rem; }
  `]
})
export class EmptyStateComponent {
  readonly CircleCheckIcon = CircleCheck;
  readonly title = input.required<string>();
  readonly description = input<string>('');
}
