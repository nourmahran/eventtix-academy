# EventTix Academy – how to run (Milestone 2)

ICS 511 Web Programming, Winter 2026. Angular front end, Laravel REST API, MySQL database, LogRocket monitoring.

## What is in this Drive
- Team report (3 pages)
- Source code (the `eventtix-academy` repository, `main` branch)
- Screenshots (`docs/submission/screenshots/`)
- 2-minute demo video
- LogRocket case study (`docs/submission/LOGROCKET-CASE-STUDY.md`)

## Requirements
- **PHP 8.4** with the extensions `pdo_mysql`, `mbstring`, `xml`, `curl`, `zip`, `bcmath` and `gd`. PHP 8.3 does not work.
- Composer 2
- MySQL 8 (or MariaDB)
- Node.js 22 and npm
- Optional: Mailpit (to see the confirmation email) and a Chrome browser (for the Angular tests)

## Run steps
Run these from the repository root.

**1. Database.** Create an empty database and user:
```sql
CREATE DATABASE eventtix;
CREATE USER 'eventtix'@'127.0.0.1' IDENTIFIED BY 'choose-a-password';
GRANT ALL ON eventtix.* TO 'eventtix'@'127.0.0.1';
```

**2. Backend.**
```bash
cd backend
composer install
cp .env.example .env
```
Edit `backend/.env`: set `DB_PASSWORD` to the password above and `EVENTTIX_DEMO_PASSWORD` to any password of 8 or more characters. `APP_DEBUG` is `false` in the example file, so error responses stay short. For development only, set it to `true` to see detailed errors; error responses then include stack traces, so never use it on a public server. Then:
```bash
php artisan key:generate
php artisan migrate
php artisan db:seed                       # creates the three demo accounts below
php artisan db:seed --class=EventSeeder   # sample events
php artisan serve --host=127.0.0.1 --port=8183
```

**3. Front end.** In a second terminal, from the repository root:
```bash
npm ci
npm start
```
Open http://127.0.0.1:4200. The Angular dev server forwards `/api` and `/sanctum` to Laravel on port 8183.

## Demo accounts
`php artisan db:seed` creates one account per role, all with the password you set in `EVENTTIX_DEMO_PASSWORD`:

| Role | Email |
|---|---|
| Student | `demo-student@example.test` |
| Admin | `demo-admin@example.test` |
| Accounting | `demo-accounting@example.test` |

Public sign-up always creates a student. To give another account a staff role, run `php artisan eventtix:set-role <email> admin` (or `accounting`) from `backend`.

## Optional: subscription email (bonus)
1. Start Mailpit (SMTP on port 1025, inbox at http://127.0.0.1:8025).
2. In `backend/.env` set `MAIL_MAILER=smtp`, `MAIL_HOST=127.0.0.1` and `MAIL_PORT=1025`.
3. From `backend`, run the queue worker: `php artisan queue:work database`.
4. Sign in, subscribe to event updates on the profile page, and open the Mailpit inbox.

## Optional: chatbot
The AI assistant needs a Google Gemini key in a private `.env` file in the repository root (`GEMINI_API_KEY`). No key is included. Without it the rest of the app works normally.

## Tests
```bash
cd backend && php artisan test      # Laravel
npm run test:ci                     # Angular (Chrome needed)
npm run test:server                 # chat server
npm run build                       # production build
```
Last run on `develop`: Laravel 61, Angular 154, chat server 9 tests passed; the build worked.

## Where each requirement is
| Requirement | Where |
|---|---|
| Laravel, MySQL, migrations | `backend/`, `backend/database/migrations` |
| REST API with CRUD | `backend/routes/api.php` |
| Server-side cookie | `eventtix_theme`, set by Laravel (`backend/app/Http/AppearanceCookie.php`) |
| Login, roles, guarded pages | Sanctum sessions, `can:` role checks, Angular route guards |
| Server-side sessions (bonus) | `sessions` table (database session driver) |
| Three LogRocket metrics | `src/app/core/monitoring/`, case study in `docs/submission/` |
| Feedback messages | `src/app/core/http/feedback.interceptor.ts` |
