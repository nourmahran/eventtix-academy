import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Login } from '../../features/auth/login/login';
import { ACCOUNT_API, AuthService } from './auth.service';

describe('Server accounts', () => {
  const user = { id: '1', username: 'campus_user', fullName: 'Campus User', email: 'c@example.test', role: 'student',
    preferences: { theme: 'dark', notificationsEnabled: true, soundEnabled: false }, createdAt: '2026-01-01' };
  let api: { current: jasmine.Spy; mutate: jasmine.Spy };

  beforeEach(() => {
    sessionStorage.clear();
    api = { current: jasmine.createSpy().and.resolveTo(null), mutate: jasmine.createSpy().and.resolveTo({ user }) };
    TestBed.configureTestingModule({ imports: [Login], providers: [provideRouter([]), { provide: ACCOUNT_API, useValue: api }] });
  });

  it('signs in through the server from the login form', async () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    const auth = TestBed.inject(AuthService);
    await auth.ready;
    const page = TestBed.createComponent(Login).componentInstance;
    page.loginForm.setValue({ username: 'Campus_User', password: 'TestPassword!42' });
    await page.onSubmit();
    expect(api.mutate).toHaveBeenCalledWith('POST', '/api/login', { login: 'campus_user', password: 'TestPassword!42' });
    expect(auth.isAuthenticated()).toBeTrue();
    expect(navigate).toHaveBeenCalledWith('/profile');
  });

  it('shows the server error and stays signed out', async () => {
    api.mutate.and.callFake(() => Promise.reject(new Error('Incorrect username, email or password.')));
    const page = TestBed.createComponent(Login).componentInstance;
    page.loginForm.setValue({ username: 'campus_user', password: 'WrongPass!1' });
    await page.onSubmit();
    expect(page.error).toContain('Incorrect');
    expect(TestBed.inject(AuthService).isAuthenticated()).toBeFalse();
  });

  it('signs out after the account is deleted, and stays signed in if deletion fails', async () => {
    const auth = TestBed.inject(AuthService);
    await auth.ready;
    await auth.login('campus_user', 'TestPassword!42');
    api.mutate.and.callFake(() => Promise.reject(new Error('Wrong password.')));
    await expectAsync(auth.deleteProfile('nope')).toBeRejected();
    expect(auth.isAuthenticated()).toBeTrue();
    api.mutate.and.resolveTo(undefined);
    await auth.deleteProfile('TestPassword!42');
    expect(api.mutate).toHaveBeenCalledWith('DELETE', '/api/user', { password: 'TestPassword!42' });
    expect(auth.isAuthenticated()).toBeFalse();
  });
});
