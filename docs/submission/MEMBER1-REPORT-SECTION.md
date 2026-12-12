# Member 1 – Accounts, Roles and Integration

## What was built
- **Laravel + MySQL backend** with migrations for users, roles, profile fields, sessions, cache and queue jobs.
- **Accounts:** registration, login, logout and a private profile (view, update, delete with current password).
- **Three roles:** student, accounting and admin. Staff roles can only be assigned by an administrator command (`eventtix:set-role`); public registration always creates a student.
- **Server-side theme cookie:** Laravel sets `eventtix_theme` for new visitors and keeps an existing choice.
- **Email bonus:** subscribing to event updates queues a confirmation email, sent by a queue worker.
- **Integration:** merged and fixed the other members' work so the Angular app talks to the Laravel API.

## Data storage
Users and profile data are stored in MySQL (`users` table with role, profile and subscription fields). Passwords are stored hashed. Sessions are stored in the `sessions` table (database driver). Bookings, events, fees, payroll, department budgets and event finance are also in MySQL. Demo roles keep a browser-only fallback for classroom use.

## Authentication and authorization
- Angular sends requests to Laravel with Sanctum cookie-based sessions; CORS allows credentials only for the listed origins.
- Every private API route requires a signed-in user. Role checks protect admin routes (event management) and finance routes (admin and accounting).
- Angular route guards hide pages by role. They are a convenience only; the server is the real check (students get 403 on admin and finance endpoints).
- When the server rejects a session (401), the app signs the user out and opens the login page, remembering the page they came from.

## Security
- Hashed passwords, validated password strength and confirmation, duplicate-account checks.
- Separate rate limits for registration and login.
- A student cannot request a staff role at signup.
- Deleting an account needs the current password.
- Seat holds, prices and the student discount are re-checked by the server, not trusted from the browser.

## Testing and errors found
Final results on `develop`: Laravel 61 tests passing, Angular 154 passing, chat server 9 passing, production build OK.
Live checks on the running app (real MySQL): registration, login/logout, profile update and delete, each role's page access, expired session, theme cookie, subscription email (caught in a local Mailpit inbox through the queue worker), student booking and cancel, admin event create/edit/delete, and accounting fees, payroll, department budgets and event finance.

| Problem found | Fix |
|---|---|
| Expired session left the user signed in | Sign out and redirect to login |
| Checkout could confirm without a valid server seat hold | Hold re-checked on confirm; hold restored in seat selection |
| Bookings and admin events saved only in the browser | Wired to the Laravel API |
| Payroll generate/history/view routes returned 500 | Routed to the real controller methods |
| Department budgets and event finance were browser-only | Moved to MySQL with tests |
| Blank line before `<?php` in `User.php` broke the backend | Removed |
| `composer.json` allowed PHP 8.3 but the lock file needed 8.4 | Requirement set to PHP 8.4 |

## Limits
The email is delivered to a local test inbox (Mailpit), not a real address. The PDF's email bonus sentence is cut off, so subscribing to event updates should be confirmed with the TA. Safari, Firefox, physical phones and screen readers were not tested.

## Screenshots (see the screenshot zip)
Registration and login, profile, access denied for a student, admin events page, Mailpit email and queue worker, theme cookie, checkout with server hold, ticket history, student fees, payroll, department budgets, event finance.
