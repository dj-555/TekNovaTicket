import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import type { UserRole } from '../models/domain.models';
import { ToastService } from '../services/toast.service';
import { AuthStore } from './auth.store';

export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthStore);
  const router = inject(Router);

  const ok = await auth.ensureInitialized();
  if (ok) {
    return true;
  }

  return router.createUrlTree(['/login'], {
    queryParams: { returnUrl: state.url }
  });
};

export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthStore);
  const router = inject(Router);

  const ok = await auth.ensureInitialized();
  if (!ok) {
    return true;
  }

  const role = auth.role();
  return router.createUrlTree([role ? auth.getRoleHomeRoute(role) : '/login']);
};

export const roleRedirectGuard: CanActivateFn = async () => {
  const auth = inject(AuthStore);
  const router = inject(Router);

  const ok = await auth.ensureInitialized();
  if (!ok) {
    return router.createUrlTree(['/login']);
  }

  const role = auth.role();
  return router.createUrlTree([role ? auth.getRoleHomeRoute(role) : '/login']);
};

export function roleGuard(allowedRoles: UserRole[]): CanActivateFn {
  return async () => {
    const auth = inject(AuthStore);
    const router = inject(Router);
    const toast = inject(ToastService);

    await auth.ensureInitialized();
    const role = auth.role();

    if (!role) {
      return router.createUrlTree(['/login']);
    }

    if (allowedRoles.includes(role)) {
      return true;
    }

    toast.warning('You do not have permission to access that portal.');
    return router.createUrlTree([auth.getRoleHomeRoute(role)]);
  };
}
