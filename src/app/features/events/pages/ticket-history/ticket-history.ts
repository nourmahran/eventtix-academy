import { TicketCode } from '../ticket-code';
import { BookingStorage, SavedTicket } from '../../services/booking-storage';

import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-ticket-history',
  standalone: true,
  imports: [RouterLink, TicketCode],
  templateUrl: './ticket-history.html',
  styleUrl: './ticket-history.scss'
})
export class TicketHistory {

  error = '';
  tickets: SavedTicket[] = [];
  constructor() {
    void this.load(inject(BookingStorage));
  }

  private async load(storage: BookingStorage): Promise<void> {
    try { this.tickets = await storage.loadTickets(); }
    catch (error) { this.error = error instanceof Error ? error.message : 'Unable to load tickets.'; }
  }
}
