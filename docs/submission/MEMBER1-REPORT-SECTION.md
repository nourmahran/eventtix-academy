# Member 1 – Accounts, Roles and Integration

## What was built
- **Laravel + MySQL backend** with migrations for users, roles, profile fields, sessions, cache and queue jobs.
- **Accounts:** registration, login, logout and a private profile (view, update, delete with current password).
- **Three roles:** student, accounting and admin. Staff roles are assigned only by an administrator command (`eventtix:set-role`); public registration always creates a student.
- **Server-side theme cookie** (`eventtix_theme`) set by Laravel for new visitors.
- **Email bonus:** subscribing to event updates queues a confirmation email, sent by a queue worker.
- **Integration:** merged and fixed the other members' work so the Angular app talks to the Laravel API.

## Data storage
Users, hashed passwords, sessions (database driver), bookings, events, fees, payroll, department budgets and event finance are stored in MySQL.

## Authentication, authorization and security
- Angular uses Sanctum cookie sessions; CORS allows credentials only for listed origins.
- Every private API route needs a signed-in user. Role checks protect admin routes (events) and finance routes (admin and accounting). Angular route guards are a convenience; the server is the real check (students get 403).
- A 401 signs the user out and opens login, remembering the page they came from.
- Password strength and confirmation are validated; registration and login have separate rate limits; deleting an account needs the current password.
- Seat holds, prices and the student discount are re-checked by the server.

## Testing and errors found
On `develop`: Laravel 61 tests, Angular 154 tests and chat server 9 tests pass; the production build works. Live checks on the running app (real MySQL) covered registration, login/logout, profile, role access, expired session, theme cookie, subscription email (caught in a local Mailpit inbox), booking, admin events and accounting pages.

| Problem found | Fix |
|---|---|
| Expired session left the user signed in | Sign out and redirect to login |
| Checkout could confirm without a valid seat hold | Hold re-checked on confirm |
| Bookings and admin events saved only in the browser | Wired to the Laravel API |
| Payroll routes returned 500 | Routed to the real controller methods |
| Department budgets and event finance were browser-only | Moved to MySQL with tests |
| `composer.json` allowed PHP 8.3 but the lock file needed 8.4 | Requirement set to PHP 8.4 |

## Limits
Email goes to a local test inbox (Mailpit), not a real address. The PDF's email bonus sentence is cut off, so it should be confirmed with the TA. Safari, Firefox, physical phones and screen readers were not tested.

Screenshots are in the screenshot folder.
