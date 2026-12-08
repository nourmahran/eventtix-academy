
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EventApi, ApiEvent } from '../../services/event-api';

@Component({
  selector: 'app-event-details',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './event-details.html',
  styleUrl: './event-details.scss'
})
export class EventDetails {
  private readonly route = inject(ActivatedRoute);
  private readonly eventApi = inject(EventApi);

  event = signal<ApiEvent | undefined>(undefined);
  error = signal('');

  constructor() {
    this.route.paramMap.subscribe(params => {
      const id = Number(params.get('id'));

      if (!Number.isInteger(id) || id <= 0) {
        this.event.set(undefined);
        return;
      }

      this.loadEvent(id);
    });
  }

  private async loadEvent(id: number): Promise<void> {
    try {
      this.error.set('');
      this.event.set(await this.eventApi.getEvent(id));
    } catch (error) {
      this.event.set(undefined);
      this.error.set(
        error instanceof Error ? error.message : 'Unable to load event.'
      );
    }
  }
}
