import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ApiService } from './services/api.service';
import { DataSyncService } from './services/data-sync.service';

export const authGuard: CanActivateFn = async (_route, state) => {
  const api = inject(ApiService);
  const router = inject(Router);

  if (!api.isAuthenticated()) {
    return router.createUrlTree(['/auth'], { queryParams: { returnUrl: state.url } });
  }

  try {
    await inject(DataSyncService).ensureLoaded();
    return true;
  } catch {
    api.logout();
    return router.createUrlTree(['/auth'], {
      queryParams: { returnUrl: state.url, sessionError: 'true' },
    });
  }
};
