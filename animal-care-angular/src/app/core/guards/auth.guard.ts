import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthService } from '../services/auth.service';

function blockArchivedUser(authService: AuthService, router: Router): boolean {
  if (authService.isCurrentUserArchived()) {
    authService.logout();
    router.navigate(['/login']);
    return false;
  }
  return true;
}

export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isLoggedIn()) {
    return blockArchivedUser(authService, router);
  }

  router.navigate(['/login']);
  return false;
};

export const adminGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isAdmin()) {
    return true;
  }

  if (authService.isUser()) {
    router.navigate(['/feed']);
    return false;
  }

  router.navigate(['/login']);
  return false;
};

export const userGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isUser()) {
    return blockArchivedUser(authService, router);
  }

  if (authService.isAdmin()) {
    router.navigate(['/admin']);
    return false;
  }

  router.navigate(['/login']);
  return false;
};

/** Allows regular users and admins (e.g. viewing member profiles from the admin dashboard). */
export const userOrAdminGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isUser()) {
    return blockArchivedUser(authService, router);
  }

  if (authService.isAdmin()) {
    return true;
  }

  router.navigate(['/login']);
  return false;
};

export const guestGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isLoggedIn()) {
    if (authService.isAdmin()) {
      router.navigate(['/admin']);
    } else {
      router.navigate(['/feed']);
    }
    return false;
  }

  return true;
};
