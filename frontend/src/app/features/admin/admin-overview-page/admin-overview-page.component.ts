import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import {
  Activity,
  Award,
  BarChart3,
  Headphones,
  LucideAngularModule,
  RotateCcw,
  TriangleAlert,
  Users
} from 'lucide-angular';
import { environment } from '../../../../environments/environment';
import { createVisibilityAwarePoller } from '../../../core/polling/visibility-poller';
import { ElapsedTimerComponent } from '../../../shared/ui/elapsed-timer/elapsed-timer.component';
import { StatusBadgeComponent } from '../../../shared/ui/status-badge/status-badge.component';
import { AdminStore } from '../admin.store';

@Component({
  selector: 'app-admin-overview-page',
  standalone: true,
  imports: [DatePipe, LucideAngularModule, StatusBadgeComponent, ElapsedTimerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-head">
      <h1 class="page-h1">Live Event Telemetry</h1>
      <button type="button" class="tn-btn tn-btn-ghost" (click)="store.loadStats()">
        Refresh Now
      </button>
    </div>

    @if (store.stats(); as stats) {
      <!-- Top 4 KPI Cards -->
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
          <div class="kpi-label">Active Interventions</div>
          <div class="kpi-value mono-num">{{ stats.counts.taken }}</div>
          <div class="kpi-meta">
            {{ stats.counts.takenEnRoute }} Coming · {{ stats.counts.inProgress }} In Progress ·
            {{ stats.supportAgents.availableCount }}/{{ stats.supportAgents.totalActiveAccounts }} free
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
          <div class="kpi-label">Fixed Tonight</div>
          <div class="kpi-value mono-num">{{ stats.counts.finished }}</div>
          <div class="kpi-meta">
            Avg fix time: {{ formatDuration(stats.sla.avgResolutionTimeSeconds) }}
          </div>
        </div>
      </section>

      @if (stats.stuckTickets.length > 0) {
        <section class="stuck-banner" role="alert">
          <div class="stuck-head">
            <lucide-icon [img]="AlertIcon" [size]="20" />
            <strong>Stuck Interventions (&gt; 25m active)</strong>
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

      <!-- Visual Charts Row -->
      <section class="two-col-grid">
        <div class="tn-card">
          <div class="card-title-row">
            <lucide-icon [img]="ChartIcon" [size]="18" class="title-icon" />
            <h2>Ticket Lifecycle Breakdown</h2>
          </div>

          <div class="bars-list">
            @for (bar of statusBars(); track bar.label) {
              <div class="bar-row">
                <div class="bar-meta">
                  <span>{{ bar.label }}</span>
                  <span class="mono-num">{{ bar.count }} ({{ bar.pct }}%)</span>
                </div>
                <div class="bar-track">
                  <div class="bar-fill" [style.width.%]="bar.pct" [style.background]="bar.color"></div>
                </div>
              </div>
            }
          </div>
        </div>

        <div class="tn-card">
          <div class="card-title-row">
            <lucide-icon [img]="ChartIcon" [size]="18" class="title-icon" />
            <h2>All-Time Priority Distribution</h2>
          </div>

          <div class="bars-list">
            @for (bar of priorityBars(); track bar.label) {
              <div class="bar-row">
                <div class="bar-meta">
                  <span>{{ bar.label }}</span>
                  <span class="mono-num">{{ bar.count }} ({{ bar.pct }}%)</span>
                </div>
                <div class="bar-track">
                  <div class="bar-fill" [style.width.%]="bar.pct" [style.background]="bar.color"></div>
                </div>
              </div>
            }
          </div>
        </div>
      </section>

      <!-- Live Mentor Activity Board -->
      <section class="tn-card section-gap">
        <div class="card-title-row">
          <lucide-icon [img]="HeadphonesIcon" [size]="18" class="title-icon" />
          <h2>Mentor Live Status &amp; Workload ({{ stats.mentorBoard.length }})</h2>
        </div>

        <div class="mentor-grid">
          @for (mentor of stats.mentorBoard; track mentor._id) {
            <div class="mentor-card" [class.busy]="mentor.currentTicket !== null">
              <div class="mentor-top">
                <div>
                  <div class="mentor-name">{{ mentor.displayName }}</div>
                  <div class="mentor-handle mono-num">&#64;{{ mentor.username }}</div>
                </div>
                @if (mentor.currentTicket; as cur) {
                  <app-status-badge [status]="cur.status" />
                } @else {
                  <span class="avail-pill">Available</span>
                }
              </div>

              @if (mentor.currentTicket; as cur) {
                <div class="mentor-work-box">
                  <div class="work-row">
                    <strong class="mono-num">#{{ cur.ticketNumber }}</strong>
                    <span>{{ cur.teamDisplayName }}</span>
                  </div>
                  <div class="work-loc">{{ cur.emplacement }}</div>
                  @if (cur.takenAt) {
                    <app-elapsed-timer [since]="cur.takenAt" suffix="active" />
                  }
                </div>
              } @else {
                <div class="mentor-idle">Waiting for next ticket in FIFO queue</div>
              }

              <div class="mentor-stats-row mono-num">
                <span>Fixed: <strong>{{ mentor.resolvedCount }}</strong></span>
                <span>Avg Fix: <strong>{{ formatDuration(mentor.avgFixSeconds) }}</strong></span>
              </div>
            </div>
          }
        </div>
      </section>

      <!-- Leaderboards Row: Top Mentors vs Most Assisted Teams -->
      <section class="two-col-grid section-gap">
        <div class="tn-card">
          <div class="card-title-row">
            <lucide-icon [img]="AwardIcon" [size]="18" class="gold-icon" />
            <h2>Top Mentors Helping Teams</h2>
          </div>

          <div class="bars-list">
            @for (m of topMentorsChart(); track m._id; let idx = $index) {
              <div class="bar-row">
                <div class="bar-meta">
                  <span>
                    <strong class="rank mono-num">#{{ idx + 1 }}</strong> {{ m.displayName }}
                  </span>
                  <span class="mono-num">{{ m.resolvedCount }} fixed</span>
                </div>
                <div class="bar-track">
                  <div class="bar-fill" [style.width.%]="m.pct" style="background: var(--tn-normal-accent)"></div>
                </div>
              </div>
            } @empty {
              <p class="empty-hint">No tickets fixed yet tonight.</p>
            }
          </div>
        </div>

        <div class="tn-card">
          <div class="card-title-row">
            <lucide-icon [img]="UsersIcon" [size]="18" class="title-icon" />
            <h2>Teams Requesting Most Support</h2>
          </div>

          <div class="bars-list">
            @for (t of topTeamsChart(); track t.teamId; let idx = $index) {
              <div class="bar-row">
                <div class="bar-meta">
                  <span>
                    <strong class="rank mono-num">#{{ idx + 1 }}</strong> {{ t.displayName }}
                  </span>
                  <span class="mono-num">{{ t.totalTickets }} tickets ({{ t.finishedTickets }} fixed)</span>
                </div>
                <div class="bar-track">
                  <div class="bar-fill" [style.width.%]="t.pct" style="background: var(--tn-primary)"></div>
                </div>
              </div>
            } @empty {
              <p class="empty-hint">No team tickets submitted yet tonight.</p>
            }
          </div>
        </div>
      </section>

      <!-- Live Recent Ticket Updates Feed -->
      <section class="tn-card section-gap">
        <div class="card-title-row">
          <lucide-icon [img]="ActivityIcon" [size]="18" class="title-icon" />
          <h2>Live Ticket Updates Feed</h2>
        </div>

        <div class="feed-list">
          @for (ev of stats.recentEvents; track ev._id) {
            <div class="feed-row">
              <span class="feed-time mono-num">{{ ev.createdAt | date:'shortTime' }}</span>
              <span class="feed-action mono-num" [class]="'act-' + ev.action.toLowerCase()">
                {{ formatAction(ev.action) }}
              </span>
              <span class="feed-desc">
                @if (ev.ticketNumber) {
                  <strong class="mono-num">#{{ ev.ticketNumber }}</strong>
                }
                <strong>{{ ev.teamDisplayName }}</strong>
                · by {{ ev.actorName }}
              </span>
            </div>
          } @empty {
            <p class="empty-hint">No ticket activity recorded yet.</p>
          }
        </div>
      </section>
    }
  `,
  styles: [`
    .page-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1rem;
      gap: 0.75rem;
      flex-wrap: wrap;
    }
    .page-h1 { margin: 0; font-size: 1.45rem; }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 1rem;
      margin-bottom: 1.25rem;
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
      margin-bottom: 1.25rem;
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

    .two-col-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 1.25rem;
    }
    @media (min-width: 860px) {
      .two-col-grid { grid-template-columns: 1fr 1fr; }
    }
    .section-gap { margin-top: 1.25rem; }

    .card-title-row {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin-bottom: 1rem;
    }
    .card-title-row h2 { margin: 0; font-size: 1.05rem; }
    .title-icon { color: var(--tn-primary); }
    .gold-icon { color: var(--tn-event-gold); }

    .bars-list { display: flex; flex-direction: column; gap: 0.8rem; }
    .bar-row { display: flex; flex-direction: column; gap: 0.3rem; }
    .bar-meta {
      display: flex;
      justify-content: space-between;
      font-size: 0.85rem;
      color: var(--tn-text-secondary);
    }
    .bar-track {
      height: 10px;
      border-radius: 9999px;
      background: var(--tn-bg-input);
      overflow: hidden;
    }
    .bar-fill {
      height: 100%;
      border-radius: 9999px;
      transition: width 250ms ease;
    }
    .rank { color: var(--tn-event-gold); margin-right: 0.25rem; }
    .empty-hint { margin: 0; color: var(--tn-text-muted); font-size: 0.875rem; }

    .mentor-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 0.9rem;
    }
    .mentor-card {
      background: var(--tn-bg-input);
      border: 1px solid var(--tn-border-subtle);
      border-radius: 12px;
      padding: 0.95rem;
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
    }
    .mentor-card.busy {
      border-color: var(--tn-accent-indigo);
      background: rgba(99, 102, 241, 0.08);
    }
    .mentor-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 0.5rem;
    }
    .mentor-name { font-weight: 700; font-size: 0.98rem; }
    .mentor-handle { font-size: 0.78rem; color: var(--tn-text-muted); }
    .avail-pill {
      padding: 0.2rem 0.55rem;
      border-radius: 9999px;
      font-size: 0.72rem;
      font-weight: 600;
      color: var(--tn-normal-text);
      background: var(--tn-normal-bg);
      border: 1px solid var(--tn-normal-accent);
    }
    .mentor-work-box {
      padding: 0.55rem 0.7rem;
      border-radius: 8px;
      background: rgba(11, 15, 25, 0.65);
      border: 1px solid var(--tn-border-subtle);
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
      font-size: 0.85rem;
    }
    .work-row { display: flex; gap: 0.4rem; align-items: center; }
    .work-loc { color: var(--tn-text-secondary); font-size: 0.8rem; }
    .mentor-idle { font-size: 0.82rem; color: var(--tn-text-muted); font-style: italic; }
    .mentor-stats-row {
      margin-top: auto;
      padding-top: 0.45rem;
      border-top: 1px solid var(--tn-border-subtle);
      display: flex;
      justify-content: space-between;
      font-size: 0.78rem;
      color: var(--tn-text-secondary);
    }

    .feed-list { display: flex; flex-direction: column; gap: 0.55rem; }
    .feed-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.6rem;
      padding: 0.5rem 0.75rem;
      border-radius: 8px;
      background: var(--tn-bg-input);
      font-size: 0.86rem;
    }
    .feed-time { color: var(--tn-text-muted); font-size: 0.78rem; min-width: 68px; }
    .feed-action {
      padding: 0.15rem 0.5rem;
      border-radius: 6px;
      font-size: 0.72rem;
      font-weight: 700;
      background: rgba(56, 189, 248, 0.14);
      color: var(--tn-primary);
    }
    .act-finished { background: var(--tn-normal-bg); color: var(--tn-normal-text); }
    .act-started_fix { background: var(--tn-status-progress-bg); color: var(--tn-status-progress-text); }
    .act-taken { background: var(--tn-status-taken-bg); color: var(--tn-status-taken-text); }
    .act-canceled, .act-admin_force_released { background: var(--tn-urgent-bg); color: var(--tn-urgent-text); }
    .feed-desc { color: var(--tn-text-secondary); }
  `]
})
export class AdminOverviewPageComponent implements OnInit {
  readonly AlertIcon = TriangleAlert;
  readonly RotateIcon = RotateCcw;
  readonly ChartIcon = BarChart3;
  readonly HeadphonesIcon = Headphones;
  readonly AwardIcon = Award;
  readonly UsersIcon = Users;
  readonly ActivityIcon = Activity;

  readonly store = inject(AdminStore);

  readonly statusBars = computed(() => {
    const s = this.store.stats();
    if (!s) return [];
    const total = Math.max(
      1,
      s.counts.pending + s.counts.takenEnRoute + s.counts.inProgress + s.counts.finished + s.counts.canceled
    );
    return [
      { label: 'Pending (Queue)', count: s.counts.pending, pct: Math.round((s.counts.pending / total) * 100), color: '#38BDF8' },
      { label: 'Coming to Help', count: s.counts.takenEnRoute, pct: Math.round((s.counts.takenEnRoute / total) * 100), color: '#818CF8' },
      { label: 'In Progress', count: s.counts.inProgress, pct: Math.round((s.counts.inProgress / total) * 100), color: '#F59E0B' },
      { label: 'Fixed', count: s.counts.finished, pct: Math.round((s.counts.finished / total) * 100), color: '#10B981' },
      { label: 'Canceled', count: s.counts.canceled, pct: Math.round((s.counts.canceled / total) * 100), color: '#64748B' }
    ];
  });

  readonly priorityBars = computed(() => {
    const s = this.store.stats();
    if (!s) return [];
    const p = s.counts.byPriorityTotal;
    const total = Math.max(1, p.URGENT + p.MEDIUM + p.NORMAL);
    return [
      { label: 'Urgent', count: p.URGENT, pct: Math.round((p.URGENT / total) * 100), color: '#F43F5E' },
      { label: 'Medium', count: p.MEDIUM, pct: Math.round((p.MEDIUM / total) * 100), color: '#F59E0B' },
      { label: 'Normal', count: p.NORMAL, pct: Math.round((p.NORMAL / total) * 100), color: '#10B981' }
    ];
  });

  readonly topMentorsChart = computed(() => {
    const s = this.store.stats();
    if (!s) return [];
    const withFixes = s.mentorBoard.filter((m) => m.resolvedCount > 0);
    const max = Math.max(1, ...withFixes.map((m) => m.resolvedCount));
    return withFixes.map((m) => ({ ...m, pct: Math.round((m.resolvedCount / max) * 100) }));
  });

  readonly topTeamsChart = computed(() => {
    const s = this.store.stats();
    if (!s) return [];
    const max = Math.max(1, ...s.topTeams.map((t) => t.totalTickets));
    return s.topTeams.map((t) => ({ ...t, pct: Math.round((t.totalTickets / max) * 100) }));
  });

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

  formatAction(action: string): string {
    switch (action) {
      case 'CREATED':
        return 'CREATED';
      case 'TAKEN':
        return 'COMING';
      case 'STARTED_FIX':
        return 'IN PROGRESS';
      case 'FINISHED':
        return 'FIXED';
      case 'RELEASED':
        return 'RELEASED';
      case 'CANCELED':
        return 'CANCELED';
      case 'ADMIN_FORCE_RELEASED':
        return 'FORCE RELEASE';
      default:
        return action;
    }
  }
}
