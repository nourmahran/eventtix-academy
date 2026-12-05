import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Shared empty-list message with an optional call to action. */
@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="empty">
      <h3>{{ title() }}</h3>
      @if (message()) { <p>{{ message() }}</p> }
      @if (actionLink() && actionLabel()) {
        <a [routerLink]="actionLink()">{{ actionLabel() }}</a>
      }
    </div>
  `,
  styles: [`
    .empty { text-align: center; padding: 2rem 1rem; color: var(--text); border: 1px dashed var(--border); border-radius: .75rem; }
    .empty p { opacity: .8; margin: .5rem 0 1rem; }
    .empty a { color: var(--accent); }
  `]
})
export class EmptyState {
  readonly title = input.required<string>();
  readonly message = input('');
  readonly actionLabel = input('');
  readonly actionLink = input('');
}