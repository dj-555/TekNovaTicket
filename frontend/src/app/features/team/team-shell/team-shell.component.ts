import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LogOut, LucideAngularModule } from 'lucide-angular';
import { AuthStore } from '../../../core/auth/auth.store';

@Component({
  selector: 'app-team-shell',
  standalone: true,
  imports: [RouterOutlet, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="tn-shell-header">
      <div class="tn-nav-inner">
        <div class="brand-left">
          <img src="/brand/TekNova.jpeg" alt="TekNova" class="nav-logo" />
          <div>
            <div class="nav-title">{{ auth.user()?.displayName }}</div>
            <div class="nav-sub">Nuit de l'Info 2027 · Team Support Portal</div>
          </div>
        </div>

        <button
          type="button"
          class="tn-btn tn-btn-ghost"
          (click)="auth.logout()"
        >
          <lucide-icon [img]="LogOutIcon" [size]="18" />
          <span>Sign Out</span>
        </button>
      </div>
    </header>

    <main class="team-main">
      <router-outlet />
    </main>
  `,
  styles: [`
    .brand-left { display: flex; align-items: center; gap: 0.75rem; }
    .nav-logo {
      height: 38px;
      width: 38px;
      border-radius: 8px;
      object-fit: cover;
      border: 1px solid var(--tn-border-strong);
    }
    .nav-title { font-weight: 700; font-size: 1rem; line-height: 1.2; }
    .nav-sub { font-size: 0.78rem; color: var(--tn-text-muted); }
    .team-main {
      max-width: 1200px;
      margin: 0 auto;
      padding: 1.25rem 1rem;
    }
  `]
})
export class TeamShellComponent {
  readonly LogOutIcon = LogOut;
  readonly auth = inject(AuthStore);
}
