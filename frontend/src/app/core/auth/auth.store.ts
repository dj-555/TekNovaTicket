import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { ApiSuccessEnvelope, UserDto, UserRole } from '../models/domain.models';

interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: UserDto;
}

const REFRESH_STORAGE_KEY = 'teknova_refresh_token';

@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly _user = signal<UserDto | null>(null);
  private readonly _accessToken = signal<string | null>(null);
  private readonly _initialized = signal(false);
  private readonly _authenticating = signal(false);

  private refreshPromise: Promise<string | null> | null = null;

  readonly user = this._user.asReadonly();
  readonly accessToken = this._accessToken.asReadonly();
  readonly initialized = this._initialized.asReadonly();
  readonly authenticating = this._authenticating.asReadonly();
  readonly isAuthenticated = computed(() => this._user() !== null && this._accessToken() !== null);
  readonly role = computed<UserRole | null>(() => this._user()?.role ?? null);

  getRoleHomeRoute(role: UserRole): string {
    switch (role) {
      case 'ADMIN':
        return '/admin/overview';
      case 'SUPPORT':
        return '/support/queue';
      case 'TEAM':
        return '/team/dashboard';
    }
  }

  async ensureInitialized(): Promise<boolean> {
    if (this._initialized()) {
      return this.isAuthenticated();
    }

    const storedRefresh = this.getStoredRefreshToken();
    if (!storedRefresh) {
      this._initialized.set(true);
      return false;
    }

    const token = await this.refreshSession();
    this._initialized.set(true);
    return token !== null;
  }

  async login(username: string, password: string): Promise<UserDto> {
    this._authenticating.set(true);
    try {
      const res = await firstValueFrom(
        this.http.post<ApiSuccessEnvelope<LoginResponse>>('/auth/login', {
          username: username.trim().toLowerCase(),
          password
        })
      );

      this.applySession(res.data);
      this._initialized.set(true);
      return res.data.user;
    } finally {
      this._authenticating.set(false);
    }
  }

  async refreshSession(): Promise<string | null> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    const storedRefresh = this.getStoredRefreshToken();
    if (!storedRefresh) {
      this.clearSession();
      return null;
    }

    this.refreshPromise = firstValueFrom(
      this.http.post<ApiSuccessEnvelope<LoginResponse>>('/auth/refresh', {
        refreshToken: storedRefresh
      })
    )
      .then((res) => {
        this.applySession(res.data);
        return res.data.accessToken;
      })
      .catch(() => {
        this.clearSession();
        return null;
      })
      .finally(() => {
        this.refreshPromise = null;
      });

    return this.refreshPromise;
  }

  async logout(): Promise<void> {
    try {
      if (this._accessToken()) {
        await firstValueFrom(this.http.post('/auth/logout', {}));
      }
    } catch {
      // Ignore network errors on logout; clear client session regardless
    } finally {
      this.clearSession();
      await this.router.navigate(['/login']);
    }
  }

  clearSession(): void {
    this._user.set(null);
    this._accessToken.set(null);
    try {
      sessionStorage.removeItem(REFRESH_STORAGE_KEY);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  private applySession(data: LoginResponse): void {
    this._user.set(data.user);
    this._accessToken.set(data.accessToken);
    try {
      sessionStorage.setItem(REFRESH_STORAGE_KEY, data.refreshToken);
    } catch {
      // Ignore storage errors
    }
  }

  private getStoredRefreshToken(): string | null {
    try {
      return sessionStorage.getItem(REFRESH_STORAGE_KEY);
    } catch {
      return null;
    }
  }
}
