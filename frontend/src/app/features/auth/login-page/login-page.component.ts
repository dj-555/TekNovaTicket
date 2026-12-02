import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Lock, LogIn, LucideAngularModule, User } from 'lucide-angular';
import { AuthStore } from '../../../core/auth/auth.store';
import type { ApiErrorEnvelope } from '../../../core/models/domain.models';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [ReactiveFormsModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="login-viewport">
      <section class="login-card">
        <div class="accent-bar"></div>

        <div class="brand-lockup">
          <img src="/brand/TekNova.jpeg" alt="TekNova" class="brand-teknova" />
          <img src="/brand/nuitdinfologo.png" alt="La Nuit de l'Info" class="brand-nuit" />
        </div>

        <header class="login-header">
          <h1>TekNovaTicket</h1>
          <p>Nuit de l'Info 2027 · Technical Support &amp; Help Dispatch</p>
        </header>

        @if (errorMessage()) {
          <div class="error-banner" role="alert">
            {{ errorMessage() }}
          </div>
        }

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="login-form">
          <div class="field">
            <label for="username" class="tn-label">
              <lucide-icon [img]="UserIcon" [size]="14" aria-hidden="true" />
              Username
            </label>
            <input
              id="username"
              type="text"
              formControlName="username"
              class="tn-input"
              placeholder="e.g. team-42 or mentor-sarah"
              autocomplete="username"
            />
          </div>

          <div class="field">
            <label for="password" class="tn-label">
              <lucide-icon [img]="LockIcon" [size]="14" aria-hidden="true" />
              Password
            </label>
            <input
              id="password"
              type="password"
              formControlName="password"
              class="tn-input"
              placeholder="Enter admin-issued password"
              autocomplete="current-password"
            />
          </div>

          <button
            type="submit"
            class="tn-btn tn-btn-primary submit-btn"
            [disabled]="form.invalid || auth.authenticating()"
          >
            <lucide-icon [img]="LogInIcon" [size]="18" aria-hidden="true" />
            <span>{{ auth.authenticating() ? 'Signing in...' : 'Sign In to Portal' }}</span>
          </button>
        </form>

        <footer class="login-footer">
          Closed event access · Accounts provisioned by Nuit de l'Info Admin
        </footer>
      </section>
    </main>
  `,
  styles: [`
    .login-viewport {
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: 1.25rem;
      background:
        radial-gradient(circle at 20% 15%, rgba(56, 189, 248, 0.12), transparent 40%),
        radial-gradient(circle at 80% 85%, rgba(99, 102, 241, 0.14), transparent 45%),
        var(--tn-bg-canvas);
    }
    .login-card {
      position: relative;
      overflow: hidden;
      width: 100%;
      max-width: 440px;
      background: var(--tn-bg-surface);
      border: 1px solid var(--tn-border-strong);
      border-radius: 18px;
      padding: 2rem 1.75rem 1.5rem;
      box-shadow: 0 24px 48px rgba(0, 0, 0, 0.55);
    }
    .accent-bar {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 4px;
      background: var(--tn-brand-gradient);
    }
    .brand-lockup {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 1.25rem;
      margin-bottom: 1.25rem;
    }
    .brand-teknova {
      height: 64px;
      width: 64px;
      object-fit: cover;
      border-radius: 12px;
      border: 1px solid var(--tn-border-strong);
    }
    .brand-nuit {
      height: 68px;
      width: auto;
      object-fit: contain;
    }
    .login-header {
      text-align: center;
      margin-bottom: 1.5rem;
    }
    .login-header h1 {
      margin: 0 0 0.25rem;
      font-size: 1.6rem;
      letter-spacing: -0.02em;
    }
    .login-header p {
      margin: 0;
      color: var(--tn-text-muted);
      font-size: 0.9rem;
    }
    .error-banner {
      background: var(--tn-urgent-bg);
      border: 1px solid var(--tn-urgent-accent);
      color: var(--tn-urgent-text);
      padding: 0.75rem 0.875rem;
      border-radius: 10px;
      font-size: 0.9rem;
      font-weight: 500;
      margin-bottom: 1rem;
    }
    .login-form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .tn-label {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
    }
    .submit-btn {
      width: 100%;
      margin-top: 0.35rem;
      min-height: 48px;
    }
    .login-footer {
      margin-top: 1.5rem;
      text-align: center;
      color: var(--tn-text-muted);
      font-size: 0.8rem;
    }
  `]
})
export class LoginPageComponent {
  readonly UserIcon = User;
  readonly LockIcon = Lock;
  readonly LogInIcon = LogIn;

  readonly auth = inject(AuthStore);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(3)]],
    password: ['', [Validators.required]]
  });

  async onSubmit(): Promise<void> {
    if (this.form.invalid) return;
    this.errorMessage.set(null);

    const { username, password } = this.form.getRawValue();

    try {
      const user = await this.auth.login(username, password);
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      const target =
        returnUrl && returnUrl.startsWith('/') ? returnUrl : this.auth.getRoleHomeRoute(user.role);
      await this.router.navigateByUrl(target);
    } catch (err) {
      if (err instanceof HttpErrorResponse) {
        const apiErr = err.error as ApiErrorEnvelope | undefined;
        this.errorMessage.set(
          apiErr?.error?.message ?? 'Unable to sign in. Please verify your credentials.'
        );
      } else {
        this.errorMessage.set('Network error. Please check your connection.');
      }
    }
  }
}
