
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { EventDetails } from './event-details';
import { EventApi, ApiEvent } from '../../services/event-api';

describe('EventDetails', () => {
  const makeEvent = (id: number): ApiEvent => ({
    id,
    title: `Event ${id}`,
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

  let eventApi: jasmine.SpyObj<EventApi>;

  beforeEach(async () => {
    eventApi = jasmine.createSpyObj<EventApi>(
      'EventApi',
      ['getEvent']
    );

    eventApi.getEvent.and.callFake(async id => makeEvent(id));

    await TestBed.configureTestingModule({
      imports: [EventDetails],
      providers: [
        provideRouter([
          { path: 'events/:id', component: EventDetails }
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: EventApi, useValue: eventApi }
      ]
    }).compileComponents();
  });

  it('should create', async () => {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl(
      '/events/1',
      EventDetails
    );

    await harness.fixture.whenStable();

    expect(component).toBeTruthy();
    expect(component.event()?.id).toBe(1);
  });

  it('updates event details when navigating between IDs on the same component', async () => {
    const harness = await RouterTestingHarness.create();

    const first = await harness.navigateByUrl(
      '/events/1',
      EventDetails
    );

    await harness.fixture.whenStable();

    expect(first.event()?.id).toBe(1);

    const second = await harness.navigateByUrl(
      '/events/2',
      EventDetails
    );

    await harness.fixture.whenStable();

    expect(second).toBe(first);
    expect(second.event()?.id).toBe(2);
    expect(eventApi.getEvent).toHaveBeenCalledWith(1);
    expect(eventApi.getEvent).toHaveBeenCalledWith(2);
  });
});
