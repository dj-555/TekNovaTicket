import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { BarChart3, Headphones, ListTodo, LogOut, LucideAngularModule, Users } from 'lucide-angular';
import { AuthStore } from '../../../core/auth/auth.store';

@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="tn-shell-header">
      <div class="tn-nav-inner">
        <div class="brand-left">
          <img src="/brand/TekNova.jpeg" alt="TekNova" class="nav-logo" />
          <div>
            <div class="nav-title">Operations Control</div>
            <div class="nav-sub">Nuit de l'Info 2027 Admin</div>
          </div>
        </div>

        <nav class="nav-tabs" aria-label="Admin Navigation">
          <a routerLink="/admin/overview" routerLinkActive="active" class="nav-link">
            <lucide-icon [img]="ChartIcon" [size]="16" />
            <span>Overview</span>
          </a>
          <a routerLink="/admin/users" routerLinkActive="active" class="nav-link">
            <lucide-icon [img]="UsersIcon" [size]="16" />
            <span>Accounts</span>
          </a>
          <a routerLink="/admin/tickets" routerLinkActive="active" class="nav-link">
            <lucide-icon [img]="ListIcon" [size]="16" />
            <span>Tickets</span>
          </a>
          <a routerLink="/support/queue" class="nav-link">
            <lucide-icon [img]="SupportIcon" [size]="16" />
            <span>Live Queue</span>
          </a>
        </nav>

        <button type="button" class="tn-btn tn-btn-ghost" (click)="auth.logout()" aria-label="Sign out">
          <lucide-icon [img]="LogOutIcon" [size]="18" />
        </button>
      </div>
    </header>

    <main class="admin-main">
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
    .nav-sub { font-size: 0.75rem; color: var(--tn-event-gold); font-weight: 600; }
    .nav-tabs { display: flex; align-items: center; gap: 0.35rem; flex-wrap: wrap; }
    .nav-link {
      text-decoration: none;
      color: var(--tn-text-secondary);
      padding: 0.45rem 0.75rem;
      border-radius: 8px;
      font-size: 0.875rem;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
    }
    .nav-link.active {
      background: rgba(56, 189, 248, 0.14);
      color: var(--tn-primary);
    }
    .admin-main {
      max-width: 1280px;
      margin: 0 auto;
      padding: 1.25rem 1rem;
    }
  `]
})
export class AdminShellComponent {
  readonly ChartIcon = BarChart3;
  readonly UsersIcon = Users;
  readonly ListIcon = ListTodo;
  readonly SupportIcon = Headphones;
  readonly LogOutIcon = LogOut;

  readonly auth = inject(AuthStore);
}
