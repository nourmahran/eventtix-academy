import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { RouterTestingHarness } from '@angular/router/testing';

import { routes } from './app.routes';
import { AuthService } from './core/auth/auth.service';
import { EventService } from './features/events/services/event';
import { BookingStorage } from './features/events/services/booking-storage';
import { Payroll } from './features/finance/payroll/payroll';
import { EventApi, ApiEvent } from './features/events/services/event-api';

describe('Comprehensive audit regressions', () => {
  let eventApi: jasmine.SpyObj<EventApi>;

  const makeEvent = (id: number): ApiEvent => ({
    id,
    title: id === 1 ? 'Cairo Music Festival' : 'Tech Innovation Summit',
    category: 'Workshop',
    status: 'Active',
    date: '2026-12-20',
    time: '18:00',
    location: 'Cairo',
    price: '200',
    image: null,
    description: `Description ${id}`,
    capacity: 40,
    ticket_tiers: [],
    booked_seats: []
  });

  beforeEach(() => {
    for (const key of [
      'eventtix.events.v1',
      'eventtix.bookings.v2',
      'eventtix.pending-booking.v1.demo-student',
      'eventtix.payroll.v1'
    ]) {
      localStorage.removeItem(key);
    }

    eventApi = jasmine.createSpyObj<EventApi>(
      'EventApi',
      ['getEvents', 'getEvent', 'createBooking', 'getBookings', 'getBooking', 'cancelBooking']
    );

    eventApi.getEvent.and.callFake(async id => makeEvent(id));
    eventApi.getEvents.and.resolveTo([makeEvent(1), makeEvent(2)]);

    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: EventApi, useValue: eventApi }
      ]
    });
  });

  afterEach(() => {
    for (const key of [
      'eventtix.events.v1',
      'eventtix.bookings.v2',
      'eventtix.pending-booking.v1.demo-student',
      'eventtix.payroll.v1'
    ]) {
      localStorage.removeItem(key);
    }
  });

  it('rejects booking an expired event', async () => {
    TestBed.inject(AuthService).startDemo('student');

    const events = TestBed.inject(EventService);

    events.updateEvent({
      ...events.getEvents()[0],
      date: '2000-01-01'
    });

    const store = TestBed.inject(BookingStorage);

    const booking = {
      eventId: 1,
      selectedSeats: ['A1'],
      isStudent: false,
      totalPrice: 350,
      discountAmount: 0,
      finalTotal: 350
    };

    store.savePending(booking);

    await expectAsync(
      store.confirm({
        ...booking,
        ticketCode: 'ET-expired-audit',
        eventTitle: 'Expired',
        eventDate: '2000-01-01',
        eventLocation: 'Cairo'
      })
    ).toBeRejectedWithError(/ended|expired/i);

    expect(store.tickets().length).toBe(0);
  });

  it('updates event details on same-component parameter navigation', async () => {
    const harness = await RouterTestingHarness.create();

    const first = await harness.navigateByUrl('/events/1');

    await harness.fixture.whenStable();

    expect(harness.routeNativeElement?.textContent)
      .toContain('Cairo Music Festival');

    const second = await harness.navigateByUrl('/events/2');

    await harness.fixture.whenStable();

    expect(second).toBe(first);
    expect(harness.routeNativeElement?.textContent)
      .toContain('Tech Innovation Summit');

    expect(harness.routeNativeElement?.textContent)
      .not.toContain('Cairo Music Festival');

    expect(eventApi.getEvent).toHaveBeenCalledWith(1);
    expect(eventApi.getEvent).toHaveBeenCalledWith(2);
  });

  it('exports monetary salary results rounded to cents', () => {
    const payroll = TestBed.runInInjectionContext(
      () => new Payroll()
    );

    const staff = {
      id: 'test',
      databaseId: 0,
      name: 'Test',
      position: 'Tutor',
      basicSalary: 0.1,
      allowances: 0.2,
      deductions: 0,
      eventAllowances: []
    };

    expect(payroll.getNetSalary(staff)).toBe(0.3);
  });
});
