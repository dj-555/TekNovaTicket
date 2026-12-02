import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { Clock, LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'app-elapsed-timer',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="timer mono-num" [class.warn]="elapsedMinutes() >= 15" [class.critical]="elapsedMinutes() >= 30">
      <lucide-icon [img]="ClockIcon" [size]="13" aria-hidden="true" />
      <span>{{ formatted() }}</span>
    </span>
  `,
  styles: [`
    .timer {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--tn-text-muted);
    }
    .timer.warn {
      color: var(--tn-medium-text);
    }
    .timer.critical {
      color: var(--tn-urgent-text);
    }
  `]
})
export class ElapsedTimerComponent {
  readonly ClockIcon = Clock;
  readonly since = input.required<string>();
  readonly suffix = input<string>('waiting');

  private readonly nowMs = signal(Date.now());
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    const id = setInterval(() => this.nowMs.set(Date.now()), 1000);
    this.destroyRef.onDestroy(() => clearInterval(id));
  }

  readonly elapsedSeconds = computed(() => {
    const start = new Date(this.since()).getTime();
    return Math.max(0, Math.floor((this.nowMs() - start) / 1000));
  });

  readonly elapsedMinutes = computed(() => Math.floor(this.elapsedSeconds() / 60));

  readonly formatted = computed(() => {
    const total = this.elapsedSeconds();
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const base =
      h > 0
        ? `${h}h ${String(m).padStart(2, '0')}m`
        : `${m}m ${String(s).padStart(2, '0')}s`;
    return this.suffix() ? `${base} ${this.suffix()}` : base;
  });
}
