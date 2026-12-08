
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { User } from '../models/user.model';

export class AccountApi {
  private readonly baseUrl = 'http://127.0.0.1:8183';

  constructor(private readonly http: HttpClient) {}

  async studentAccountId(username: string): Promise<string> {
    try {
      const result = await firstValueFrom(
        this.http.get<{ id: string }>(
          `${this.baseUrl}/api/students/by-username/${encodeURIComponent(username.trim().toLowerCase())}`,
          { withCredentials: true }
        )
      );
      return result.id;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 404) {
        throw new Error('Registered student username not found.');
      }
      throw new Error('Unable to look up the student account.');
    }
  }

  async current(): Promise<User | null> {
    try {
      return await firstValueFrom(
        this.http.get<User>(`${this.baseUrl}/api/user`, {
          withCredentials: true
        })
      );
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        return null;
      }
      throw error;
    }
  }

  async mutate<T>(method: string, path: string, body?: object): Promise<T> {
    try {
      await firstValueFrom(
        this.http.get(`${this.baseUrl}/sanctum/csrf-cookie`, {
          responseType: 'text',
          withCredentials: true
        })
      );

      const token = this.readCookie('XSRF-TOKEN');

      if (!token) {
        throw new Error('CSRF cookie was not received.');
      }

      const headers = new HttpHeaders({
        Accept: 'application/json',
        'X-XSRF-TOKEN': token
      });

      return await firstValueFrom(
        this.http.request<T>(method, `${this.baseUrl}${path}`, {
          body,
          headers,
          withCredentials: true
        })
      );
    } catch (error) {
      if (error instanceof Error && !(error instanceof HttpErrorResponse)) {
        throw error;
      }

      if (error instanceof HttpErrorResponse) {
        const validation = Object.values(
          error.error?.errors ?? {}
        )
          .flat()
          .find(value => typeof value === 'string');

        if (typeof validation === 'string') {
          throw new Error(validation);
        }

        if (
          error.status > 0 &&
          error.status < 500 &&
          typeof error.error?.message === 'string'
        ) {
          throw new Error(error.error.message);
        }
      }

      throw new Error(
        'EventTix could not reach the account service. Please try again.'
      );
    }
  }

  private readCookie(name: string): string | null {
    if (typeof document === 'undefined') {
      return null;
    }

    const prefix = `${name}=`;
    const cookie = document.cookie
      .split('; ')
      .find(item => item.startsWith(prefix));

    return cookie
      ? decodeURIComponent(cookie.slice(prefix.length))
      : null;
  }
}
