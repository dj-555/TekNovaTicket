import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { KeyRound, LucideAngularModule, Power, UserPlus } from 'lucide-angular';
import type { UserDto, UserRole } from '../../../core/models/domain.models';
import { ToastService } from '../../../core/services/toast.service';
import { AdminStore } from '../admin.store';

@Component({
  selector: 'app-admin-users-page',
  standalone: true,
  imports: [ReactiveFormsModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="users-grid">
      <section class="tn-card">
        <h1 class="section-h1">Provision Account</h1>
        <p class="section-sub">Create Team or Tech Support credentials (no public sign-up).</p>

        <form [formGroup]="form" (ngSubmit)="onCreate()" class="user-form">
          <div>
            <label for="role" class="tn-label">Role</label>
            <select id="role" formControlName="role" class="tn-select">
              <option value="TEAM">Competing Team (TEAM)</option>
              <option value="SUPPORT">Tech Support Mentor (SUPPORT)</option>
              <option value="ADMIN">Event Admin (ADMIN)</option>
            </select>
          </div>

          <div>
            <label for="u-name" class="tn-label">Username (auto-lowercased)</label>
            <input id="u-name" formControlName="username" class="tn-input" placeholder="e.g. team-42 or mentor-alex" />
          </div>

          <div>
            <label for="d-name" class="tn-label">Display Name</label>
            <input id="d-name" formControlName="displayName" class="tn-input" placeholder="e.g. Team 42 — CyberOwls" />
          </div>

          <div>
            <label for="pass" class="tn-label">Initial Password (min 8 chars)</label>
            <input id="pass" type="text" formControlName="password" class="tn-input" placeholder="Nuit2027-Pass!" />
          </div>

          @if (form.controls.role.value === 'TEAM') {
            <div>
              <label for="t-code" class="tn-label">Team Code (optional)</label>
              <input id="t-code" formControlName="teamCode" class="tn-input" placeholder="e.g. T-042" />
            </div>
            <div>
              <label for="t-loc" class="tn-label">Default Physical Emplacement (optional)</label>
              <input id="t-loc" formControlName="defaultEmplacement" class="tn-input" placeholder="Building B · Room B204 · Table 14" />
            </div>
          }

          <button type="submit" class="tn-btn tn-btn-primary" [disabled]="form.invalid || creating()">
            <lucide-icon [img]="UserPlusIcon" [size]="18" />
            <span>{{ creating() ? 'Provisioning...' : 'Create Account' }}</span>
          </button>
        </form>
      </section>

      <section class="tn-card">
        <div class="dir-head">
          <h2 class="section-h1">Provisioned Directory ({{ store.users().length }})</h2>
        </div>

        <div class="user-list">
          @for (u of store.users(); track u._id) {
            <div class="user-row">
              <div class="user-info">
                <div class="user-top">
                  <strong>{{ u.displayName }}</strong>
                  <span class="role-chip mono-num">{{ u.role }}</span>
                  @if (!u.isActive) {
                    <span class="disabled-chip">DISABLED</span>
                  }
                </div>
                <div class="user-sub mono-num">&#64;{{ u.username }}</div>
                @if (u.teamProfile?.defaultEmplacement) {
                  <div class="user-loc">{{ u.teamProfile?.defaultEmplacement }}</div>
                }
              </div>

              <div class="user-actions">
                <button
                  type="button"
                  class="tn-btn tn-btn-ghost"
                  (click)="onResetPassword(u)"
                  title="Reset Password"
                >
                  <lucide-icon [img]="KeyIcon" [size]="16" />
                  <span>Reset PW</span>
                </button>
                <button
                  type="button"
                  class="tn-btn"
                  [class.tn-btn-danger]="u.isActive"
                  [class.tn-btn-success]="!u.isActive"
                  (click)="store.toggleUserActive(u)"
                >
                  <lucide-icon [img]="PowerIcon" [size]="16" />
                  <span>{{ u.isActive ? 'Disable' : 'Enable' }}</span>
                </button>
              </div>
            </div>
          }
        </div>
      </section>
    </div>
  `,
  styles: [`
    .users-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 1.25rem;
    }
    @media (min-width: 960px) {
      .users-grid { grid-template-columns: 380px 1fr; align-items: start; }
    }
    .section-h1 { margin: 0 0 0.25rem; font-size: 1.25rem; }
    .section-sub { margin: 0 0 1rem; color: var(--tn-text-muted); font-size: 0.875rem; }
    .user-form { display: flex; flex-direction: column; gap: 0.85rem; }
    .user-list { display: flex; flex-direction: column; gap: 0.75rem; margin-top: 0.75rem; }
    .user-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      flex-wrap: wrap;
      padding: 0.85rem;
      border-radius: 12px;
      background: var(--tn-bg-input);
      border: 1px solid var(--tn-border-subtle);
    }
    .user-top { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
    .role-chip {
      font-size: 0.72rem;
      font-weight: 700;
      padding: 0.15rem 0.5rem;
      border-radius: 9999px;
      background: rgba(56, 189, 248, 0.15);
      color: var(--tn-primary);
    }
    .disabled-chip {
      font-size: 0.72rem;
      font-weight: 700;
      padding: 0.15rem 0.5rem;
      border-radius: 9999px;
      background: var(--tn-urgent-bg);
      color: var(--tn-urgent-text);
    }
    .user-sub { font-size: 0.82rem; color: var(--tn-text-muted); }
    .user-loc { font-size: 0.82rem; color: var(--tn-text-secondary); margin-top: 0.2rem; }
    .user-actions { display: flex; gap: 0.5rem; }
  `]
})
export class AdminUsersPageComponent implements OnInit {
  readonly UserPlusIcon = UserPlus;
  readonly KeyIcon = KeyRound;
  readonly PowerIcon = Power;

  readonly store = inject(AdminStore);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  readonly creating = signal(false);

  readonly form = this.fb.nonNullable.group({
    role: ['TEAM' as UserRole, [Validators.required]],
    username: ['', [Validators.required, Validators.pattern(/^[a-zA-Z0-9_-]{3,32}$/)]],
    displayName: ['', [Validators.required, Validators.minLength(2)]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    teamCode: [''],
    defaultEmplacement: ['']
  });

  ngOnInit(): void {
    void this.store.loadUsers();
  }

  async onCreate(): Promise<void> {
    if (this.form.invalid) return;
    this.creating.set(true);
    const val = this.form.getRawValue();
    try {
      const user = await this.store.createUser({
        username: val.username.trim().toLowerCase(),
        displayName: val.displayName.trim(),
        password: val.password,
        role: val.role,
        teamProfile:
          val.role === 'TEAM'
            ? {
                ...(val.teamCode.trim() ? { teamCode: val.teamCode.trim() } : {}),
                ...(val.defaultEmplacement.trim()
                  ? { defaultEmplacement: val.defaultEmplacement.trim() }
                  : {})
              }
            : null
      });
      if (user) {
        this.form.patchValue({ username: '', displayName: '', password: '', teamCode: '', defaultEmplacement: '' });
      }
    } finally {
      this.creating.set(false);
    }
  }

  async onResetPassword(user: UserDto): Promise<void> {
    const newPass = window.prompt(`Enter new password (min 8 chars) for ${user.username}:`);
    if (!newPass) return;
    if (newPass.length < 8) {
      this.toast.error('Password must be at least 8 characters.');
      return;
    }
    await this.store.resetUserPassword(user._id, newPass);
  }
}
