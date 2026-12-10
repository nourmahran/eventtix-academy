import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LOGROCKET_SDK, LogRocketSdk, MonitoringService } from './monitoring.service';

describe('MonitoringService', () => {
  let sdk: jasmine.SpyObj<LogRocketSdk>;
  let service: MonitoringService;

  beforeEach(() => {
    sdk = jasmine.createSpyObj<LogRocketSdk>('LogRocket', ['init', 'track', 'captureException']);
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: LOGROCKET_SDK, useValue: sdk }] });
    service = TestBed.inject(MonitoringService);
  });

  it('does nothing without an app id', () => {
    service.start('');
    service.trackApi('GET', '/api/events', 200, 20);
    expect(sdk.init).not.toHaveBeenCalled();
    expect(sdk.track).not.toHaveBeenCalled();
  });

  it('starts once with input masking enabled', () => {
    service.start('team/app');
    service.start('team/app');
    expect(sdk.init).toHaveBeenCalledTimes(1);
    expect(sdk.init.calls.mostRecent().args[1]?.dom?.inputSanitizer).toBeTrue();
  });

  it('never sends request or response bodies or headers', () => {
    service.start('team/app');
    const network = sdk.init.calls.mostRecent().args[1]?.network;
    const request = network?.requestSanitizer?.({ url: '/api/login', method: 'POST', headers: { 'x-xsrf-token': 'secret' }, body: '{"password":"x"}' } as never) as { headers: object; body?: unknown };
    const response = network?.responseSanitizer?.({ status: 200, headers: { 'set-cookie': 'a=b' }, body: '{"token":"x"}' } as never) as { headers: object; body?: unknown };
    expect(request.body).toBeUndefined();
    expect(request.headers).toEqual({});
    expect(response.body).toBeUndefined();
    expect(response.headers).toEqual({});
  });

  it('tracks api latency with ids removed from the path', () => {
    service.start('team/app');
    service.trackApi('GET', '/api/events/12?x=1', 200, 41.6);
    expect(sdk.track).toHaveBeenCalledWith('api_latency', { method: 'GET', path: '/api/events/:id', status: 200, ms: 42 });
    expect(service.counters.apiFailures).toBe(0);
  });

  it('counts network and server failures as client errors', () => {
    service.start('team/app');
    service.trackApi('POST', '/api/bookings', 500, 90);
    service.trackApi('GET', '/api/events', 0, 5);
    service.trackApi('POST', '/api/register', 422, 30);
    expect(service.counters.apiRequests).toBe(3);
    expect(service.counters.apiFailures).toBe(2);
    expect(sdk.track).toHaveBeenCalledWith('client_error', { source: 'api', path: '/api/bookings', status: 500 });
  });

  it('reports script errors', () => {
    service.start('team/app');
    service.trackClientError(new Error('boom'));
    expect(service.counters.clientErrors).toBe(1);
    expect(sdk.captureException).toHaveBeenCalled();
  });
});