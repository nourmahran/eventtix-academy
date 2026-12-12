
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/auth/auth.service';
import { BookingStorage } from '../../services/booking-storage';
import { EventApi, ApiEvent, ApiTicketTier } from '../../services/event-api';
import { CheckoutDraftService } from '../../../../shared/services/checkout-draft.service';

@Component({
  selector: 'app-seat-selection',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './seat-selection.html',
  styleUrl: './seat-selection.scss'
})
export class SeatSelection {
  private readonly storage = inject(BookingStorage);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly eventApi = inject(EventApi);
  private readonly drafts = inject(CheckoutDraftService);

  eventId = Number(this.route.snapshot.paramMap.get('id'));
  event: ApiEvent | null = null;
  error = '';
  loading = true;

  rows = ['A', 'B', 'C', 'D', 'E'];
  seatsPerRow = [1, 2, 3, 4, 5, 6, 7, 8];

  bookedSeats: string[] = [];
  selectedSeats = signal<string[]>([]);

  constructor() {
    void this.refreshSeats();
  }

  get ticketTier(): ApiTicketTier | undefined {
    return this.event?.ticket_tiers[0];
  }

  get closed(): boolean {
    if (!this.event) return true;

    const eventDate = new Date(this.event.date);
    const today = new Date();

    return eventDate.getTime() < new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    ).getTime();
  }

  get availableSeats(): number {
    return this.ticketTier?.available_seats ?? 0;
  }

  get pricePerSeat(): number {
    return Number(this.ticketTier?.price ?? this.event?.price ?? 0);
  }

  get discountPercent(): number {
    return Number(this.ticketTier?.student_discount_percent ?? 0);
  }

  isStudent = signal(this.auth.hasRole(['student']));

  totalPrice = computed(() =>
    Math.round(this.selectedSeats().length * this.pricePerSeat * 100) / 100
  );

  discountAmount = computed(() =>
    this.isStudent() && this.auth.hasRole(['student'])
      ? Math.round(this.totalPrice() * this.discountPercent) / 100
      : 0
  );

  finalTotal = computed(() =>
    Math.round((this.totalPrice() - this.discountAmount()) * 100) / 100
  );

  async refreshSeats(): Promise<void> {
    this.loading = true;
    this.error = '';

    try {
      if (!Number.isInteger(this.eventId) || this.eventId <= 0) {
        throw new Error('Invalid event.');
      }

      const latestEvent = await this.eventApi.getEvent(this.eventId);

      this.event = latestEvent;
      this.bookedSeats = latestEvent.booked_seats ?? [];

      this.selectedSeats.update(current =>
        current.filter(seat => !this.isBooked(seat))
      );
    } catch (error) {
      this.error = error instanceof Error
        ? error.message
        : 'Unable to load seat availability.';
    } finally {
      this.loading = false;
    }
  }

  isSelected(seat: string): boolean {
    return this.selectedSeats().includes(seat);
  }

  isBooked(seat: string): boolean {
    const row = seat.charCodeAt(0) - 64;
    const number = Number(seat.slice(1));
    const seatPosition = (row - 1) * 8 + number;

    return seatPosition > (this.event?.capacity ?? 40) ||
      this.bookedSeats.includes(seat);
  }

  toggleSeat(seat: string): void {
    if (this.loading || this.closed || this.error || this.isBooked(seat)) {
      return;
    }

    this.selectedSeats.update(current =>
      current.includes(seat)
        ? current.filter(item => item !== seat)
        : [...current, seat]
    );
  }

  async proceedToCheckout(): Promise<void> {
    if (
      this.loading ||
      this.closed ||
      this.selectedSeats().length === 0 ||
      !this.event ||
      !this.ticketTier
    ) {
      return;
    }

    const booking = {
      eventId: this.eventId,
      ticketTierId: this.ticketTier.id,
      selectedSeats: this.selectedSeats(),
      isStudent: this.isStudent() && this.auth.hasRole(['student']),
      totalPrice: this.totalPrice(),
      discountAmount: this.discountAmount(),
      finalTotal: this.finalTotal()
    };

    try {
      this.storage.savePending(booking);

      // Real accounts also hold the seats in the Laravel session (15 minutes).
      // Checkout refuses to confirm a booking without this hold.
      if (this.auth.serverMode) {
        await this.drafts.save(this.eventId, booking.selectedSeats, booking.isStudent);
      }

      void this.router.navigate(['/events', this.eventId, 'checkout']);
    } catch (error) {
      this.error = error instanceof Error
        ? error.message
        : 'Unable to save booking.';
    }
  }
}
