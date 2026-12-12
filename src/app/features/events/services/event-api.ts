
import { Injectable, inject } from '@angular/core';
import {
  HttpClient,
  HttpErrorResponse,
  HttpHeaders
} from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export interface ApiTicketTier {
  id: number;
  event_id: number;
  name: string;
  price: string;
  total_seats: number;
  available_seats: number;
  student_discount_percent: number;
}

export interface ApiEvent {
  id: number;
  title: string;
  category: string;
  status: string;
  date: string;
  time: string | null;
  location: string;
  price: string;
  image: string | null;
  description: string;
  capacity: number;
  ticket_tiers: ApiTicketTier[];
  booked_seats: string[];
}

export interface ApiTicket {
  id: number;
  event_id: number;
  ticket_tier_id: number;
  seat_number: string;
  ticket_reference: string;
  qr_code_data: string | null;
  status: string;
  event?: ApiEvent;
  ticket_tier?: ApiTicketTier;
}

export interface ApiBooking {
  id: number;
  user_id: number;
  booking_reference: string;
  subtotal: string;
  discount_amount: string;
  total_amount: string;
  status: string;
  tickets: ApiTicket[];
  created_at?: string;
}

export interface EventPayload {
  title: string;
  category: string;
  status: string;
  date: string;
  time: string | null;
  location: string;
  price: number;
  image: string | null;
  description: string;
  capacity: number;
}

export interface CreateBookingRequest {
  event_id: number;
  ticket_tier_id: number;
  selected_seats: string[];
}

@Injectable({ providedIn: 'root' })
export class EventApi {
  private readonly http = inject(HttpClient);

  private readonly baseUrl = '';

  async getEvents(): Promise<ApiEvent[]> {
    return firstValueFrom(
      this.http.get<ApiEvent[]>(
        `${this.baseUrl}/api/events`,
        { withCredentials: true }
      )
    );
  }

  async getEvent(id: number): Promise<ApiEvent> {
    return firstValueFrom(
      this.http.get<ApiEvent>(
        `${this.baseUrl}/api/events/${id}`,
        { withCredentials: true }
      )
    );
  }

  async createEvent(data: EventPayload): Promise<ApiEvent> {
    return this.request<ApiEvent>('POST', '/api/events', data);
  }

  async updateEvent(id: number, data: EventPayload): Promise<ApiEvent> {
    return this.request<ApiEvent>('PUT', `/api/events/${id}`, data);
  }

  async deleteEvent(id: number): Promise<void> {
    await this.request<{ message: string }>('DELETE', `/api/events/${id}`);
  }

  async createBooking(
    data: CreateBookingRequest
  ): Promise<ApiBooking> {
    const result = await this.request<{
      message: string;
      booking: ApiBooking;
    }>('POST', '/api/bookings', data);

    return result.booking;
  }

  async getBookings(): Promise<ApiBooking[]> {
    const result = await this.request<{
      bookings: ApiBooking[];
    }>('GET', '/api/bookings');

    return result.bookings;
  }

  async getBooking(id: number): Promise<ApiBooking> {
    const result = await this.request<{
      booking: ApiBooking;
    }>('GET', `/api/bookings/${id}`);

    return result.booking;
  }

  async cancelBooking(id: number): Promise<void> {
    await this.request<{ message: string }>(
      'DELETE',
      `/api/bookings/${id}`
    );
  }

  private async request<T>(
    method: string,
    path: string,
    body?: object
  ): Promise<T> {
    try {
      await firstValueFrom(
        this.http.get(
          `${this.baseUrl}/sanctum/csrf-cookie`,
          {
            responseType: 'text',
            withCredentials: true
          }
        )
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
        this.http.request<T>(
          method,
          `${this.baseUrl}${path}`,
          {
            body,
            headers,
            withCredentials: true
          }
        )
      );
    } catch (error) {
      if (error instanceof Error && !(error instanceof HttpErrorResponse)) {
        throw error;
      }

      if (error instanceof HttpErrorResponse) {
        const response = error.error as {
          errors?: Record<string, unknown[]>;
          message?: string;
        };

        const validation = Object.values(
          response?.errors ?? {}
        )
          .flat()
          .find(value => typeof value === 'string');

        if (typeof validation === 'string') {
          throw new Error(validation);
        }

        if (response?.message) {
          throw new Error(response.message);
        }
      }

      throw new Error(
        'EventTix could not reach the booking service. Please try again.'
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
