import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { LogOut, LucideAngularModule, Radio, ShieldCheck, Volume2, VolumeX } from 'lucide-angular';
import { AuthStore } from '../../../core/auth/auth.store';
import { SoundAlertService } from '../../../core/services/sound-alert.service';
import { QueueStore } from '../support.store';

@Component({
  selector: 'app-support-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="tn-shell-header">
      <div class="tn-nav-inner">
        <div class="brand-left">
          <img src="/brand/TekNova.jpeg" alt="TekNova" class="nav-logo" />
          <div>
            <div class="nav-title">Tech Support Dispatch</div>
            <div class="sync-pill">
              <lucide-icon [img]="RadioIcon" [size]="12" class="pulse-icon" aria-hidden="true" />
              <span>{{ queueStore.lastSyncedAt() ? 'Live FIFO Sync' : 'Connecting...' }}</span>
            </div>
          </div>
        </div>

        <nav class="nav-tabs" aria-label="Support Navigation">
          <a routerLink="/support/queue" routerLinkActive="active" class="nav-link">
            Queue ({{ queueStore.summary().totalPending }})
          </a>
          <a routerLink="/support/resolved" routerLinkActive="active" class="nav-link">
            Resolved
          </a>
          @if (auth.role() === 'ADMIN') {
            <a routerLink="/admin/overview" class="nav-link admin-link">
              <lucide-icon [img]="ShieldIcon" [size]="14" />
              Admin
            </a>
          }
        </nav>

        <div class="user-right">
          <span class="user-name">{{ auth.user()?.displayName }}</span>
          <button
            type="button"
            class="tn-btn tn-btn-ghost logout-btn"
            (click)="sound.toggleMute()"
            [attr.aria-label]="sound.muted() ? 'Unmute ticket sound' : 'Mute ticket sound'"
            [title]="sound.muted() ? 'Unmute ticket sound' : 'Mute ticket sound'"
          >
            <lucide-icon [img]="sound.muted() ? VolumeXIcon : Volume2Icon" [size]="18" />
          </button>
          <button
            type="button"
            class="tn-btn tn-btn-ghost logout-btn"
            (click)="auth.logout()"
            aria-label="Sign out"
          >
            <lucide-icon [img]="LogOutIcon" [size]="18" />
          </button>
        </div>
      </div>
    </header>

    <main class="support-main">
      <router-outlet />
    </main>
  `,
  styles: [`
    .brand-left { display: flex; align-items: center; gap: 0.65rem; }
    .nav-logo {
      height: 36px;
      width: 36px;
      border-radius: 8px;
      object-fit: cover;
      border: 1px solid var(--tn-border-strong);
    }
    .nav-title { font-weight: 700; font-size: 0.95rem; line-height: 1.2; }
    .sync-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      font-size: 0.75rem;
      color: var(--tn-normal-text);
    }
    .pulse-icon { color: var(--tn-normal-accent); }
    .nav-tabs { display: flex; align-items: center; gap: 0.35rem; }
    .nav-link {
      text-decoration: none;
      color: var(--tn-text-secondary);
      padding: 0.45rem 0.75rem;
      border-radius: 8px;
      font-size: 0.875rem;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
    }
    .nav-link.active {
      background: rgba(56, 189, 248, 0.14);
      color: var(--tn-primary);
    }
    .admin-link { color: var(--tn-event-gold); }
    .user-right { display: flex; align-items: center; gap: 0.5rem; }
    .user-name {
      font-size: 0.85rem;
      color: var(--tn-text-secondary);
      display: none;
    }
    @media (min-width: 640px) {
      .user-name { display: inline; }
    }
    .logout-btn { padding: 0.5rem; min-width: 44px; }
    .support-main {
      max-width: 860px;
      margin: 0 auto;
      padding: 1rem;
    }
  `]
})
export class SupportShellComponent {
  readonly RadioIcon = Radio;
  readonly LogOutIcon = LogOut;
  readonly ShieldIcon = ShieldCheck;
  readonly Volume2Icon = Volume2;
  readonly VolumeXIcon = VolumeX;

  readonly auth = inject(AuthStore);
  readonly queueStore = inject(QueueStore);
  readonly sound = inject(SoundAlertService);
}
