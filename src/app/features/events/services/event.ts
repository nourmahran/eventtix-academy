import { LocalRecord, money, text } from '../../../shared/services/local-record';

import { Injectable, Injector, inject, signal } from '@angular/core';
import { AuthService } from '../../../core/auth/auth.service';
import { ApiEvent, EventApi, EventPayload } from './event-api';

export interface Event {
  id: number;
  title: string;
  category: string;
  date: string;
  location: string;
  price: number;
  image: string;
  description: string;
  time?: string;
  capacity?: number;
}

export const fromApiEvent = (event: ApiEvent): Event => ({
  id: event.id,
  title: event.title,
  category: event.category,
  date: String(event.date).slice(0, 10),
  time: event.time ? String(event.time).slice(0, 5) : '',
  location: event.location,
  price: Number(event.price),
  image: event.image ?? '',
  description: event.description ?? '',
  capacity: event.capacity
});

const toPayload = (event: Event): EventPayload => ({
  title: event.title.trim(),
  category: event.category,
  status: 'published',
  date: event.date,
  time: event.time ? event.time : null,
  location: event.location.trim(),
  price: Number(event.price),
  image: event.image?.trim() ? event.image.trim() : null,
  description: event.description?.trim() ? event.description.trim() : 'No description provided.',
  capacity: event.capacity ?? 40
});

export const seatNumber = (seat: string): number => (seat.charCodeAt(0) - 65) * 8 + Number(seat.slice(1));
export const eventEnded = (event: Event): boolean => {
  const end = new Date(`${event.date}T${event.time || '23:59:59'}`);
  return !Number.isFinite(end.getTime()) || end.getTime() <= Date.now();
};
export const validEventDate = (date: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(date) &&
  Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;

@Injectable({
  providedIn: 'root'
})
export class EventService {

  private readonly seed: Event[] = [
    {
      id: 1,
      title: 'Cairo Music Festival',
      category: 'Concert',
      date: '2026-12-15',
      location: 'Cairo, Egypt',
      price: 350,
      image: 'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=800',
      description: 'Experience an unforgettable night of live music.'
    },
    {
      id: 2,
      title: 'Tech Innovation Summit',
      category: 'Conference',
      date: '2026-12-20',
      location: 'New Cairo, Egypt',
      price: 200,
      image: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800',
      description: 'Discover the latest technology and innovations.'
    },
    {
      id: 3,
      title: 'Creative Photography Workshop',
      category: 'Workshop',
      date: '2026-12-25',
      location: 'Giza, Egypt',
      price: 150,
      image: 'https://images.unsplash.com/photo-1452587925148-ce544e77e70d?w=800',
      description: 'Learn photography techniques from professionals.'
    },
    {
      id: 4,
      title: 'Live Jazz Night',
      category: 'Concert',
      date: '2027-01-05',
      location: 'Zamalek, Cairo',
      price: 250,
      image: 'https://images.unsplash.com/photo-1516280440614-37939bbacd81?w=800',
      description: 'Enjoy an evening of live jazz performances.'
    }
  ];
  private readonly record = new LocalRecord<Event[]>('eventtix.events.v1', this.seed, value =>
    Array.isArray(value) && value.every(e => e && Number.isInteger(e.id) && e.id > 0 &&
      text(e.title) && text(e.category) && validEventDate(e.date) && text(e.location) &&
      money(e.price) && (e.capacity === undefined || (Number.isInteger(e.capacity) && e.capacity >= 1 && e.capacity <= 40)) &&
      (e.time === undefined || e.time === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(e.time)) && typeof e.image === 'string' && typeof e.description === 'string') && new Set(value.map(e => e.id)).size === value.length);
  readonly error = this.record.error;
  private events = signal<Event[]>(this.record.value);


  private readonly injector = inject(Injector);

  /** True when the app talks to the Laravel API (the events then live in MySQL). */
  get serverMode(): boolean {
    try { return this.injector.get(AuthService).serverMode; } catch { return false; }
  }

  /** Loads the published events from the server. Offline or demo mode keeps the local copy. */
  async sync(): Promise<void> {
    if (!this.serverMode) return;
    try {
      this.events.set((await this.injector.get(EventApi).getEvents()).map(fromApiEvent));
    } catch { /* keep what we already have */ }
  }

  async saveOnServer(event: Event, creating: boolean): Promise<void> {
    const api = this.injector.get(EventApi);
    if (creating) await api.createEvent(toPayload(event));
    else await api.updateEvent(event.id, toPayload(event));
    await this.sync();
  }

  async removeOnServer(id: number): Promise<void> {
    await this.injector.get(EventApi).deleteEvent(id);
    await this.sync();
  }

  getEvents(): Event[] {
    return this.events();
  }

  getEventById(id: number): Event | undefined {
    return this.events().find(event => event.id === id);
  }
  assertCurrent(): void { this.record.assertCurrent(); }
  addEvent(event: Event): void {
  if (this.getEventById(event.id)) throw new Error('An event with this ID already exists.');
  const next = [...this.events(), event];
  this.record.save(next);
  this.events.set(next);
}

removeEvent(id: number): void {
  if (!this.getEventById(id)) throw new Error('Event no longer exists.');
  const next = this.events().filter(event => event.id !== id);
  this.record.save(next); this.events.set(next);
}

updateEvent(updatedEvent: Event): void {
  if (!this.getEventById(updatedEvent.id)) throw new Error('Event no longer exists.');
  const next = this.events().map(event => event.id === updatedEvent.id ? updatedEvent : event);
  this.record.save(next);
  this.events.set(next);
}
}
