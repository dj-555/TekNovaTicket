import type { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard, roleRedirectGuard } from './core/auth/auth.guards';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [roleRedirectGuard],
    children: []
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/login-page/login-page.component').then(
        (m) => m.LoginPageComponent
      )
  },
  {
    path: 'support',
    canActivate: [authGuard, roleGuard(['SUPPORT', 'ADMIN'])],
    loadComponent: () =>
      import('./features/support/support-shell/support-shell.component').then(
        (m) => m.SupportShellComponent
      ),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'queue' },
      {
        path: 'queue',
        loadComponent: () =>
          import('./features/support/support-queue-page/support-queue-page.component').then(
            (m) => m.SupportQueuePageComponent
          )
      },
      {
        path: 'resolved',
        loadComponent: () =>
          import('./features/support/support-resolved-page/support-resolved-page.component').then(
            (m) => m.SupportResolvedPageComponent
          )
      }
    ]
  },
  {
    path: 'team',
    canActivate: [authGuard, roleGuard(['TEAM'])],
    loadComponent: () =>
      import('./features/team/team-shell/team-shell.component').then(
        (m) => m.TeamShellComponent
      ),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/team/team-dashboard-page/team-dashboard-page.component').then(
            (m) => m.TeamDashboardPageComponent
          )
      }
    ]
  },
  {
    path: 'admin',
    canActivate: [authGuard, roleGuard(['ADMIN'])],
    loadComponent: () =>
      import('./features/admin/admin-shell/admin-shell.component').then(
        (m) => m.AdminShellComponent
      ),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'overview' },
      {
        path: 'overview',
        loadComponent: () =>
          import('./features/admin/admin-overview-page/admin-overview-page.component').then(
            (m) => m.AdminOverviewPageComponent
          )
      },
      {
        path: 'users',
        loadComponent: () =>
          import('./features/admin/admin-users-page/admin-users-page.component').then(
            (m) => m.AdminUsersPageComponent
          )
      },
      {
        path: 'tickets',
        loadComponent: () =>
          import('./features/admin/admin-tickets-page/admin-tickets-page.component').then(
            (m) => m.AdminTicketsPageComponent
          )
      }
    ]
  },
  {
    path: '**',
    redirectTo: ''
  }
];
