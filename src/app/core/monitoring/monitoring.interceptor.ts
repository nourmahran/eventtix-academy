import { ErrorHandler, Injectable, inject } from '@angular/core';
import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { tap } from 'rxjs';
import { MonitoringService } from './monitoring.service';

/** Measures how long each /api and /sanctum request takes. */
export const monitoringInterceptor: HttpInterceptorFn = (req, next) => {
  if (!/^\/(api|sanctum)\//.test(req.url)) return next(req);
  const monitoring = inject(MonitoringService);
  const started = performance.now();
  return next(req).pipe(tap({
    next: event => { if (event instanceof HttpResponse) monitoring.trackApi(req.method, req.url, event.status, performance.now() - started); },
    error: (error: HttpErrorResponse) => monitoring.trackApi(req.method, req.url, error.status, performance.now() - started)
  }));
};

/** Reports unexpected script errors, then lets Angular log them as usual. */
@Injectable()
export class MonitoringErrorHandler extends ErrorHandler {
  private readonly monitoring = inject(MonitoringService);
  override handleError(error: unknown): void {
    this.monitoring.trackClientError(error);
    super.handleError(error);
  }
}