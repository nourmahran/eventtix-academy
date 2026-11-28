import { Component, input } from '@angular/core';

/** Shared loading indicator. Announced politely to screen readers. */
@Component({
  selector: 'app-loading-state',
  standalone: true,
  template: `
    <div class="loading" role="status" aria-live="polite">
      <span class="spinner" aria-hidden="true"></span>
      <span>{{ label() }}</span>
    </div>
  `,
  styles: [`
    .loading { display: flex; align-items: center; gap: .75rem; padding: 1.25rem; color: var(--text); }
    .spinner {
      width: 1.25rem; height: 1.25rem; border-radius: 50%;
      border: 3px solid var(--border); border-top-color: var(--accent);
      animation: spin .8s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .spinner { animation: none; } }
  `]
})
export class LoadingState {
  readonly label = input('Loading…');
}