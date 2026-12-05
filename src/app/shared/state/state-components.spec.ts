import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EmptyState } from './empty-state';
import { LoadingState } from './loading-state';

@Component({
  imports: [LoadingState, EmptyState],
  template: `
    <app-loading-state label="Checking your seat hold…" />
    <app-empty-state title="No tickets yet" message="Book an event first." actionLabel="Explore events" actionLink="/events" />
    <app-empty-state title="Nothing here" />
  `
})
class Host {}

describe('shared state components', () => {
  let root: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    root = fixture.nativeElement;
  });

  it('announces the loading label as a polite status', () => {
    const status = root.querySelector('[role="status"]');
    expect(status?.textContent).toContain('Checking your seat hold…');
    expect(status?.getAttribute('aria-live')).toBe('polite');
  });

  it('shows the empty title, message and action link', () => {
    const first = root.querySelectorAll('.empty')[0];
    expect(first.querySelector('h3')?.textContent).toBe('No tickets yet');
    expect(first.querySelector('p')?.textContent).toContain('Book an event first.');
    expect(first.querySelector('a')?.getAttribute('href')).toBe('/events');
  });

  it('omits the message and action when they are not given', () => {
    const second = root.querySelectorAll('.empty')[1];
    expect(second.querySelector('p')).toBeNull();
    expect(second.querySelector('a')).toBeNull();
  });
});