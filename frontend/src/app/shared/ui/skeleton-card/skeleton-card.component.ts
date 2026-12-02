import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-skeleton-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="skel-card" aria-hidden="true">
      <div class="skel-row">
        <div class="skel-pill w-24"></div>
        <div class="skel-pill w-20"></div>
      </div>
      <div class="skel-bar w-full"></div>
      <div class="skel-bar w-3-4"></div>
      <div class="skel-btn"></div>
    </div>
  `,
  styles: [`
    .skel-card {
      min-height: 168px;
      background: var(--tn-bg-surface);
      border: 1px solid var(--tn-border-subtle);
      border-radius: 14px;
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      animation: pulse 1.6s ease-in-out infinite;
    }
    .skel-row { display: flex; justify-content: space-between; }
    .skel-pill { height: 22px; border-radius: 9999px; background: var(--tn-bg-elevated); }
    .skel-bar { height: 16px; border-radius: 6px; background: var(--tn-bg-elevated); }
    .skel-btn { height: 44px; border-radius: 10px; background: var(--tn-bg-elevated); margin-top: auto; }
    .w-24 { width: 96px; }
    .w-20 { width: 80px; }
    .w-full { width: 100%; }
    .w-3-4 { width: 75%; }
    @keyframes pulse {
      0%, 100% { opacity: 0.55; }
      50% { opacity: 0.9; }
    }
  `]
})
export class SkeletonCardComponent {}
