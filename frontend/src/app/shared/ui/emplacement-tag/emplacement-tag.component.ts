import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LucideAngularModule, MapPin } from 'lucide-angular';

@Component({
  selector: 'app-emplacement-tag',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="emplacement-box" [class.prominent]="prominent()">
      <lucide-icon [img]="MapPinIcon" [size]="16" [strokeWidth]="2.2" class="pin" aria-hidden="true" />
      <span class="loc">{{ location() }}</span>
    </div>
  `,
  styles: [`
    .emplacement-box {
      display: flex;
      align-items: flex-start;
      gap: 0.5rem;
      padding: 0.5rem 0.75rem;
      border-radius: 10px;
      background: var(--tn-bg-input);
      border: 1px solid var(--tn-border-strong);
      color: var(--tn-text-primary);
      font-weight: 700;
      font-size: 0.95rem;
    }
    .emplacement-box.prominent {
      font-size: 1.0625rem;
      border-color: var(--tn-primary);
      background: rgba(56, 189, 248, 0.08);
    }
    .pin {
      color: var(--tn-primary);
      flex-shrink: 0;
      margin-top: 2px;
    }
    .loc {
      word-break: break-word;
    }
  `]
})
export class EmplacementTagComponent {
  readonly MapPinIcon = MapPin;
  readonly location = input.required<string>();
  readonly prominent = input(false);
}
