import { SoundService } from '../../../../core/preferences/sound.service';
import { TicketCode } from '../ticket-code';
import { BookingStorage, Booking, SavedTicket } from '../../services/booking-storage';
import { AuthService } from '../../../../core/auth/auth.service';

import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EventService } from '../../services/event';
import { CheckoutDraftService } from '../../../../shared/services/checkout-draft.service';
import { LoadingState } from '../../../../shared/state/loading-state';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [RouterLink, TicketCode, LoadingState],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss'
})
export class Checkout {
  private readonly sound = inject(SoundService);
  private readonly storage = inject(BookingStorage);
  private readonly auth = inject(AuthService);
  private readonly drafts = inject(CheckoutDraftService);
  error = '';
  private route = inject(ActivatedRoute);
  private eventService = inject(EventService);

  eventId = Number(this.route.snapshot.paramMap.get('id'));
  event = this.eventService.getEventById(this.eventId);

  savedTicket: SavedTicket | null = null;
  busy = false;

  private readBooking(): Booking | null {
    try { return this.storage.pending(this.eventId); }
    catch (error) { this.error = error instanceof Error ? error.message : 'Unable to load booking.'; return null; }
  }
  booking = this.readBooking();

  selectedSeats = this.booking?.selectedSeats ?? [];
  isStudent = !!this.booking?.isStudent && this.auth.hasRole(['student']);
  totalPrice = Math.round(this.selectedSeats.length * (this.event?.price ?? 0) * 100) / 100;
  discountAmount = this.isStudent ? Math.round(this.totalPrice * 10) / 100 : 0;
  finalTotal = Math.round((this.totalPrice - this.discountAmount) * 100) / 100;

 confirmed = false;
  /** True when the 15-minute server hold is gone, so the booking cannot be confirmed. */
  holdExpired = false; verifying = false;

  constructor() { void this.verifyHold(); }

  /** Returns true only when the server still holds exactly the seats shown on this page. */
  private async verifyHold(): Promise<boolean> {
    if (!this.auth.serverMode || !this.booking) return true;
    this.verifying = true;
    try {
      const draft = await this.drafts.get();
      const held = !!draft && draft.eventId === this.eventId &&
        [...draft.seats].sort().join() === [...this.selectedSeats].sort().join();
      if (!held) {
        this.holdExpired = true;
        this.error = 'Your seat hold has expired or changed. Please select your seats again.';
      }
      return held;
    } catch {
      // Unknown is not the same as held: block this attempt, but allow a retry.
      this.error = 'We could not check your seat hold. Please try again.';
      return false;
    } finally { this.verifying = false; }
  }

ticketCode = '';

async confirmBooking(): Promise<void> {
  if (this.busy || this.confirmed || this.holdExpired || !this.booking || !this.event || this.selectedSeats.length === 0) return;
  this.error = '';
  this.busy = true;
  if (this.auth.serverMode && !(await this.verifyHold())) { this.busy = false; return; }
  const ticketCode = 'ET-' + crypto.randomUUID();
  try {
    this.savedTicket = await this.storage.confirm({ ...this.booking, totalPrice: this.totalPrice, discountAmount: this.discountAmount, finalTotal: this.finalTotal, isStudent: this.isStudent, ticketCode, eventTitle: this.event.title, eventDate: this.event.date, eventLocation: this.event.location });
    this.ticketCode = this.savedTicket.ticketCode;
    this.confirmed = true;
    if (this.auth.serverMode) { try { await this.drafts.clear(); } catch { /* The hold expires on its own. */ } }
    void this.sound.success();
  } catch (error) { this.error = error instanceof Error ? error.message : 'Unable to confirm booking.'; void this.sound.error(); }
  finally { this.busy = false; }
}
}
