import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AdminEvents } from './admin-events';
import { EventService } from '../../services/event';
import { EventApi } from '../../services/event-api';

describe('AdminEvents', () => {
  let component: AdminEvents;
  let fixture: ComponentFixture<AdminEvents>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideRouter([])],
      imports: [AdminEvents]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AdminEvents);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('with the server API', () => {
    let api: jasmine.SpyObj<EventApi>;
    let service: EventService;

    beforeEach(() => {
      api = jasmine.createSpyObj<EventApi>('EventApi', ['getEvents', 'createEvent', 'updateEvent', 'deleteEvent']);
      api.getEvents.and.resolveTo([]);
      api.createEvent.and.resolveTo({} as never);
      api.updateEvent.and.resolveTo({} as never);
      api.deleteEvent.and.resolveTo();
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: EventApi, useValue: api }], imports: [AdminEvents] });
      service = TestBed.inject(EventService);
      Object.defineProperty(service, 'serverMode', { get: () => true });
      fixture = TestBed.createComponent(AdminEvents);
      component = fixture.componentInstance;
    });

    it('creates events on the server, not only in the browser', async () => {
      component.form = { ...component.emptyEvent(), title: 'Server Workshop', date: '2030-01-15', location: 'Cairo', price: 120, capacity: 30, description: 'x' };
      await component.saveEvent();
      expect(api.createEvent).toHaveBeenCalledTimes(1);
      expect(api.createEvent.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ title: 'Server Workshop', status: 'published', price: 120, capacity: 30 }));
      expect(localStorage.getItem('eventtix.events.v1') ?? '').not.toContain('Server Workshop');
    });

    it('updates and deletes through the API', async () => {
      spyOn(window, 'confirm').and.returnValue(true);
      component.editEvent({ id: 7, title: 'Old', category: 'Concert', date: '2030-02-01', location: 'Giza', price: 90, image: '', description: 'd', capacity: 20 });
      component.form.title = 'New';
      await component.saveEvent();
      expect(api.updateEvent).toHaveBeenCalledWith(7, jasmine.objectContaining({ title: 'New' }));
      await component.deleteEvent({ id: 7, title: 'New', category: 'Concert', date: '2030-02-01', location: 'Giza', price: 90, image: '', description: 'd', capacity: 20 });
      expect(api.deleteEvent).toHaveBeenCalledWith(7);
    });

    it('shows the server message when it rejects a change', async () => {
      api.createEvent.and.rejectWith(new Error('The capacity field is required.'));
      component.form = { ...component.emptyEvent(), title: 'Bad', date: '2030-01-15', location: 'Cairo', price: 10, capacity: 5, description: 'x' };
      await component.saveEvent();
      expect(component.error).toBe('The capacity field is required.');
    });
  });
});
