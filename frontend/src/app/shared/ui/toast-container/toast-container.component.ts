import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CircleAlert, CircleCheck, Info, LucideAngularModule, TriangleAlert, X } from 'lucide-angular';
import { type ToastKind, ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toast-stack" aria-live="polite" aria-atomic="true">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="toast" [class]="'toast-' + toast.kind" role="status">
          <lucide-icon [img]="iconFor(toast.kind)" [size]="18" aria-hidden="true" />
          <span class="msg">{{ toast.message }}</span>
          <button
            type="button"
            class="close-btn"
            (click)="toastService.dismiss(toast.id)"
            aria-label="Dismiss notification"
          >
            <lucide-icon [img]="XIcon" [size]="16" />
          </button>
        </div>
      }
    </div>
  `,
  styles: [`
    .toast-stack {
      position: fixed;
      bottom: 1rem;
      right: 1rem;
      z-index: 50;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      max-width: min(420px, calc(100vw - 2rem));
    }
    .toast {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      padding: 0.75rem 0.875rem;
      border-radius: 12px;
      background: var(--tn-bg-elevated);
      border: 1px solid var(--tn-border-strong);
      color: var(--tn-text-primary);
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.45);
      font-size: 0.9rem;
      font-weight: 500;
    }
    .toast-success { border-color: var(--tn-normal-accent); }
    .toast-warning { border-color: var(--tn-medium-accent); }
    .toast-error { border-color: var(--tn-urgent-accent); }
    .toast-info { border-color: var(--tn-primary); }
    .msg { flex: 1; }
    .close-btn {
      background: transparent;
      border: none;
      color: var(--tn-text-muted);
      padding: 0.25rem;
      display: inline-flex;
      border-radius: 6px;
    }
    .close-btn:hover { color: var(--tn-text-primary); }
  `]
})
export class ToastContainerComponent {
  readonly toastService = inject(ToastService);
  readonly XIcon = X;

  iconFor(kind: ToastKind) {
    switch (kind) {
      case 'success':
        return CircleCheck;
      case 'warning':
        return TriangleAlert;
      case 'error':
        return CircleAlert;
      default:
        return Info;
    }
  }
}
