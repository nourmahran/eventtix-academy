import { Injectable, InjectionToken, inject } from '@angular/core';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import LogRocket from 'logrocket';
import { MONITORING_APP_ID } from './monitoring.config';

export type LogRocketSdk = Pick<typeof LogRocket, 'init' | 'track' | 'captureException'>;
export const LOGROCKET_SDK = new InjectionToken<LogRocketSdk>('LogRocket SDK', { providedIn: 'root', factory: () => LogRocket });

/**
 * Sends three frontend metrics to LogRocket: page_load, api_latency and client_error.
 * Bodies and headers of requests are never sent, and inputs are masked.
 */
@Injectable({ providedIn: 'root' })
export class MonitoringService {
  private readonly sdk = inject(LOGROCKET_SDK);
  private readonly router = inject(Router);
  private started = false;
  private firstLoad = true;
  private navigationStart = 0;

  /** Local counters, used for tests and for the report. */
  readonly counters = { apiRequests: 0, apiFailures: 0, clientErrors: 0 };

  start(appId: string = MONITORING_APP_ID): void {
    if (this.started || !appId) return;
    this.started = true;
        console.log('[monitoring] started with', appId);
    this.sdk.init(appId, {
      dom: { inputSanitizer: true },
      network: {
        requestSanitizer: request => { request.headers = {}; request.body = undefined; return request; },
        responseSanitizer: response => { response.headers = {}; response.body = undefined; return response; }
      }
    });
    this.router.events.subscribe(event => {
      if (event instanceof NavigationStart) this.navigationStart = performance.now();
      if (event instanceof NavigationEnd) {
        const ms = this.firstLoad ? performance.now() : performance.now() - this.navigationStart;
        this.sdk.track('page_load', { path: this.cleanPath(event.urlAfterRedirects), ms: Math.round(ms), kind: this.firstLoad ? 'initial' : 'route' });
        this.firstLoad = false;
      }
    });
  }

  trackApi(method: string, url: string, status: number, ms: number): void {
    this.counters.apiRequests++;
    const failed = status === 0 || status >= 500;
    if (failed) this.counters.apiFailures++;
    if (!this.started) return;
    this.sdk.track('api_latency', { method, path: this.cleanPath(url), status, ms: Math.round(ms) });
    if (failed) this.sdk.track('client_error', { source: 'api', path: this.cleanPath(url), status });
  }

  trackClientError(error: unknown): void {
    this.counters.clientErrors++;
    if (!this.started) return;
    const message = error instanceof Error ? error.message : String(error);
    this.sdk.track('client_error', { source: 'script', message: message.slice(0, 200) });
    this.sdk.captureException(error instanceof Error ? error : new Error(message));
  }

  /** Removes query strings and numeric ids so paths group together in dashboards. */
  private cleanPath(url: string): string {
    return url.split('?')[0].split('#')[0].replace(/\/\d+/g, '/:id');
  }
}