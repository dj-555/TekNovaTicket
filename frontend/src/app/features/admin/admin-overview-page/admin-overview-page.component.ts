import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { LucideAngularModule, RotateCcw, TriangleAlert } from 'lucide-angular';
import { environment } from '../../../../environments/environment';
import { createVisibilityAwarePoller } from '../../../core/polling/visibility-poller';
import { AdminStore } from '../admin.store';

@Component({
  selector: 'app-admin-overview-page',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-h1">Live Event Telemetry</h1>

    @if (store.stats(); as stats) {
      <section class="kpi-grid">
        <div class="tn-card kpi-card">
          <div class="kpi-label">Pending in FIFO Queue</div>
          <div class="kpi-value mono-num">{{ stats.counts.pending }}</div>
          <div class="kpi-meta">
            Urgent: {{ stats.counts.byPriorityPending.URGENT }} ·
            Medium: {{ stats.counts.byPriorityPending.MEDIUM }} ·
            Normal: {{ stats.counts.byPriorityPending.NORMAL }}
          </div>
        </div>

        <div class="tn-card kpi-card">
          <div class="kpi-label">Active Interventions (TAKEN)</div>
          <div class="kpi-value mono-num">{{ stats.counts.taken }}</div>
          <div class="kpi-meta">
            {{ stats.supportAgents.availableCount }} of {{ stats.supportAgents.totalActiveAccounts }} mentors available
          </div>
        </div>

        <div class="tn-card kpi-card">
          <div class="kpi-label">Average Wait Time</div>
          <div class="kpi-value mono-num">{{ formatDuration(stats.sla.avgWaitTimeSeconds) }}</div>
          <div class="kpi-meta">
            Oldest waiting: {{ formatDuration(stats.sla.oldestPendingSeconds) }}
          </div>
        </div>

        <div class="tn-card kpi-card">
          <div class="kpi-label">Resolved Tonight</div>
          <div class="kpi-value mono-num">{{ stats.counts.finished }}</div>
          <div class="kpi-meta">
            Avg resolution: {{ formatDuration(stats.sla.avgResolutionTimeSeconds) }}
          </div>
        </div>
      </section>

      @if (stats.stuckTickets.length > 0) {
        <section class="stuck-banner" role="alert">
          <div class="stuck-head">
            <lucide-icon [img]="AlertIcon" [size]="20" />
            <strong>Stuck Interventions (&gt; 25m in TAKEN)</strong>
          </div>

          <div class="stuck-list">
            @for (item of stats.stuckTickets; track item._id) {
              <div class="stuck-row">
                <div>
                  <span class="mono-num">#{{ item.ticketNumber }}</span> ·
                  <strong>{{ item.teamDisplayName }}</strong> ({{ item.emplacement }}) —
                  Held by {{ item.takenByDisplayName }} for {{ formatDuration(item.takenDurationSeconds) }}
                </div>
                <button
                  type="button"
                  class="tn-btn tn-btn-danger"
                  (click)="store.forceReleaseTicket(item._id)"
                >
                  <lucide-icon [img]="RotateIcon" [size]="16" />
                  <span>Force Release</span>
                </button>
              </div>
            }
          </div>
        </section>
      }
    }
  `,
  styles: [`
    .page-h1 { margin: 0 0 1rem; font-size: 1.45rem; }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 1rem;
      margin-bottom: 1.5rem;
    }
    .kpi-label { font-size: 0.85rem; color: var(--tn-text-muted); font-weight: 600; }
    .kpi-value { font-size: 2rem; font-weight: 700; margin: 0.35rem 0; color: var(--tn-primary); }
    .kpi-meta { font-size: 0.82rem; color: var(--tn-text-secondary); }
    .stuck-banner {
      background: var(--tn-medium-bg);
      border: 1px solid var(--tn-medium-accent);
      border-radius: 14px;
      padding: 1.15rem;
      color: var(--tn-medium-text);
    }
    .stuck-head { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.75rem; }
    .stuck-list { display: flex; flex-direction: column; gap: 0.6rem; }
    .stuck-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      flex-wrap: wrap;
      padding: 0.65rem 0.75rem;
      border-radius: 10px;
      background: rgba(11, 15, 25, 0.55);
      color: var(--tn-text-primary);
    }
  `]
})
export class AdminOverviewPageComponent implements OnInit {
  readonly AlertIcon = TriangleAlert;
  readonly RotateIcon = RotateCcw;
  readonly store = inject(AdminStore);

  constructor() {
    createVisibilityAwarePoller(
      () => this.store.loadStats(),
      environment.adminPollIntervalMs
    );
  }

  ngOnInit(): void {
    void this.store.loadStats();
  }

  formatDuration(seconds: number): string {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}m ${String(s).padStart(2, '0')}s`;
  }
}
