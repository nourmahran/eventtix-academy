import { provideRouter, Router } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SeatSelection } from './seat-selection';
import { AuthService } from '../../../../core/auth/auth.service';
import { CheckoutDraftService } from '../../../../shared/services/checkout-draft.service';
import { ApiEvent } from '../../services/event-api';
import { BookingStorage } from '../../services/booking-storage';

import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

describe('SeatSelection', () => {
  let component: SeatSelection;
  let fixture: ComponentFixture<SeatSelection>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
      imports: [SeatSelection]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SeatSelection);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('server seat hold', () => {
    const event: ApiEvent = {
      id: 1, title: 'Test', category: 'Concert', status: 'published', date: '2999-01-01', time: '20:00',
      location: 'Cairo', price: '350.00', image: null, description: '', capacity: 40, booked_seats: [],
      ticket_tiers: [{ id: 7, event_id: 1, name: 'General', price: '350.00', total_seats: 40, available_seats: 40, student_discount_percent: 10 }]
    };

    function prepare(serverMode: boolean) {
      const auth = TestBed.inject(AuthService);
      (auth as { serverMode: boolean }).serverMode = serverMode;
      const drafts = TestBed.inject(CheckoutDraftService);
      const save = spyOn(drafts, 'save').and.resolveTo({ eventId: 1, seats: ['A1'], studentDiscount: false, expiresAt: '' });
      component.event = event;
      component.loading = false;
      component.selectedSeats.set(['A1']);
      spyOn(TestBed.inject(BookingStorage), 'savePending').and.stub();
      spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
      return save;
    }

    it('holds the seats on the server before checkout for real accounts', async () => {
      const save = prepare(true);
      await component.proceedToCheckout();
      expect(save).toHaveBeenCalledOnceWith(component.eventId, ['A1'], jasmine.any(Boolean));
    });

    it('does not call the server hold for demo roles', async () => {
      const save = prepare(false);
      await component.proceedToCheckout();
      expect(save).not.toHaveBeenCalled();
    });

    it('stays on the page and shows the error when the hold fails', async () => {
      const save = prepare(true);
      save.and.rejectWith(new Error('Seat already booked.'));
      await component.proceedToCheckout();
      expect(component.error).toBe('Seat already booked.');
      expect(TestBed.inject(Router).navigate).not.toHaveBeenCalled();
    });
  });
});
