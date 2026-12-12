import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../../core/auth/auth.service';
import { ApiBooking, EventApi } from './event-api';
import { BookingStorage, SavedTicket } from './booking-storage';

describe('BookingStorage for real accounts (MySQL)', () => {
  const booking: ApiBooking = {
    id: 5, user_id: 1, booking_reference: 'BK-123', subtotal: '700.00', discount_amount: '70.00', total_amount: '630.00',
    status: 'confirmed', created_at: '2026-12-12T10:00:00Z',
    tickets: [
      { id: 1, event_id: 1, ticket_tier_id: 7, seat_number: 'A1', ticket_reference: 'T1', qr_code_data: null, status: 'active' },
      { id: 2, event_id: 1, ticket_tier_id: 7, seat_number: 'A2', ticket_reference: 'T2', qr_code_data: null, status: 'active' }
    ]
  };
  let api: jasmine.SpyObj<EventApi>;
  let storage: BookingStorage;

  const ticket: SavedTicket = {
    eventId: 1, ticketTierId: 7, selectedSeats: ['A1', 'A2'], isStudent: true, totalPrice: 700, discountAmount: 70,
    finalTotal: 630, ticketCode: 'ET-local', eventTitle: 'Cairo Music Festival', eventDate: '2026-12-15', eventLocation: 'Cairo, Egypt'
  };

  beforeEach(() => {
    localStorage.clear();
    api = jasmine.createSpyObj<EventApi>('EventApi', ['createBooking', 'getBookings']);
    TestBed.configureTestingModule({
      providers: [
        { provide: EventApi, useValue: api },
        { provide: AuthService, useValue: { serverMode: true, user: () => ({ id: '1', fullName: 'QA Student' }), hasRole: () => true } }
      ]
    });
    storage = TestBed.inject(BookingStorage);
    localStorage.setItem('eventtix.pending-booking.v1.1', JSON.stringify({
      eventId: 1, ticketTierId: 7, selectedSeats: ['A1', 'A2'], isStudent: true, totalPrice: 700, discountAmount: 70, finalTotal: 630
    }));
  });

  it('saves the booking through the API and uses the server reference as the ticket code', async () => {
    api.createBooking.and.resolveTo(booking);
    const saved = await storage.confirm(ticket);
    expect(api.createBooking).toHaveBeenCalledOnceWith({ event_id: 1, ticket_tier_id: 7, selected_seats: ['A1', 'A2'] });
    expect(saved.ticketCode).toBe('BK-123');
    expect(saved.finalTotal).toBe(630);
    expect(saved.eventTitle).toBe('Cairo Music Festival');
    expect(localStorage.getItem('eventtix.pending-booking.v1.1')).toBeNull();
  });

  it('writes nothing to the browser ticket ledger', async () => {
    api.createBooking.and.resolveTo(booking);
    await storage.confirm(ticket);
    expect(localStorage.getItem('eventtix.bookings.v2')).toBeNull();
  });

  it('keeps the pending booking and reports the server error when the API rejects it', async () => {
    api.createBooking.and.rejectWith(new Error('Seat A1 is already booked.'));
    await expectAsync(storage.confirm(ticket)).toBeRejectedWithError('Seat A1 is already booked.');
    expect(localStorage.getItem('eventtix.pending-booking.v1.1')).not.toBeNull();
  });

  it('lists tickets from the API and hides cancelled bookings', async () => {
    api.getBookings.and.resolveTo([booking, { ...booking, id: 6, booking_reference: 'BK-OLD', status: 'cancelled' }]);
    const list = await storage.loadTickets();
    expect(list.length).toBe(1);
    expect(list[0].ticketCode).toBe('BK-123');
    expect(list[0].selectedSeats).toEqual(['A1', 'A2']);
  });
});
