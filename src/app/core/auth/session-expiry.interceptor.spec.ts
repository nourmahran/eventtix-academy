import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';
import { sessionExpiryInterceptor } from './session-expiry.interceptor';

describe('sessionExpiryInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let auth: { isAuthenticated: jasmine.Spy; expireSession: jasmine.Spy };
  let router: { url: string; navigate: jasmine.Spy };

  beforeEach(() => {
    auth = { isAuthenticated: jasmine.createSpy().and.returnValue(true), expireSession: jasmine.createSpy() };
    router = { url: '/profile', navigate: jasmine.createSpy().and.resolveTo(true) };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([sessionExpiryInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: router },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  function fail(method: string, url: string, status: number): void {
    http.request(method, url).subscribe({ error: () => {} });
    backend.expectOne(url).flush({}, { status, statusText: 'Error' });
  }

  it('signs out and remembers the page when the session is rejected', () => {
    fail('PATCH', '/api/user', 401);
    expect(auth.expireSession).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: '/profile' } });
  });

  it('leaves wrong passwords, the startup check and other errors alone', () => {
    fail('POST', '/api/login', 401);
    fail('GET', '/api/user', 401);
    fail('PATCH', '/api/user', 403);
    expect(auth.expireSession).not.toHaveBeenCalled();
  });

  it('does nothing for a guest', () => {
    auth.isAuthenticated.and.returnValue(false);
    fail('GET', '/api/checkout-draft', 401);
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
