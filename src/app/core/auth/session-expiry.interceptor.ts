import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injector, inject } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { AuthService } from './auth.service';

// A 401 from these does not mean an existing session ended: the first is the
// startup "who am I?" check, the others are the sign-in forms themselves.
const IGNORED = ['/api/user:GET', '/api/login:POST', '/api/register:POST'];

/** Signs the UI out and opens the login page when the server rejects the session. */
export const sessionExpiryInterceptor: HttpInterceptorFn = (req, next) => {
  const injector = inject(Injector);
  const path = req.url.split('?')[0];
  if (!path.startsWith('/api/') || IGNORED.includes(`${path}:${req.method}`)) return next(req);

  return next(req).pipe(
    tap({
      error: (error: unknown) => {
        if (!(error instanceof HttpErrorResponse) || error.status !== 401) return;
        // Resolved late: AuthService itself depends on HttpClient.
        const auth = injector.get(AuthService);
        if (!auth.isAuthenticated()) return;
        const router = injector.get(Router);
        auth.expireSession();
        void router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
      },
    }),
  );
};
