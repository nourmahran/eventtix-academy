# EventTix QA checklist (Milestone 2)

Status values: PASS, FAIL, PARTIAL, BLOCKED, NOT TESTED. Update a row only after running the check.

## Automated tests

| # | Check | Command | Run by | Date | Status |
|---|-------|---------|--------|------|--------|
| A1 | Angular unit tests | `npm run test:ci` | Member 4 | 2026-11-28 | PASS |
| A2 | Laravel feature tests (accounts, checkout draft) | `cd backend && php artisan test` | Member 4 | 2026-11-28 | PASS |
| A3 | Chat server tests | `npm run test:server` | Member 4 | 2026-11-28 | PASS (9 of 9) |

## Manual checks

| # | Area | Steps | Expected | Run by | Date | Status |
|---|------|-------|----------|--------|------|--------|
| M1 | Chatbot key safety | `.env` ignored; search source and history for `AIza`; inspect `/api/chat` in DevTools | No key in Git, Angular source, or network traffic | Member 4 | 2026-11-28 | PASS |
| M2 | Chatbot with key | Ask a question in the help widget | A reply appears | Member 4 | 2026-11-28 | PASS |
| M3 | Chatbot without key | Remove key, restart, ask a question | Readable error, no crash | Member 4 | 2026-11-28 | PASS |
| M4 | Audio bonus | Enable sound in profile; confirm a booking; force an error; disable sound | Success chime, error tone, silence when off | Member 4 | 2026-11-28 | PASS |
| M5 | Animations and reduced motion | Browse pages; emulate reduced motion | Animations run, then stop with reduced motion | Member 4 | 2026-11-28 | PASS |
| M6 | Server session hold | Select seats, continue; check `POST /api/checkout-draft` 201; refresh checkout; confirm; check `DELETE` 204 | Hold survives refresh and is cleared after confirm | Member 4 | 2026-11-28 | PASS |
| M7 | Hold expiry | Delete the session cookie after creating a hold, then reload checkout | Session ends or "seat hold has expired" shown, confirm disabled | Member 4 | 2026-11-28 | PASS |
| M8 | Server error messages | Stop Laravel, then click Continue to Checkout | "Cannot reach the server" toast | Member 4 | 2026-11-28 | PASS |
| M9 | Student journey | Register, verify, browse, book, view ticket | Booking saved in MySQL and visible after re-login | Member 1 | 2026-12-12 | PASS (booking saved in MySQL, ticket history after reload, cancel frees seats; re-login not re-tested) |
| M10 | Admin journey | Event create, edit, delete | Changes persist | Member 1 | 2026-12-12 | PASS (create, edit, delete in MySQL; delete refused when tickets exist) |
| M11 | Accounting journey | Student fees, payroll, event budget | Changes persist | Member 1 | 2026-12-12 | PASS (fees, invoice, payment, payroll, department budgets and event finance saved in MySQL) |
| M12 | Email bonus | Subscribe to event updates; create an event; run `php artisan queue:work database` | Email reaches the dev mail catcher | Member 1 | 2026-12-12 | PASS (confirmation email delivered to Mailpit through the queue worker; dev mail catcher only) |
| M13 | Responsive | Check main pages at 360px, 768px, 1280px | No horizontal scroll, controls usable | Member 4 | 2026-11-28 | PASS |
| M14 | Accessibility | Tab through the main flows; check labels, focus, contrast; Lighthouse accessibility scan | Everything reachable and labelled | Member 4 | 2026-11-28 | PASS |
| M15 | Performance | Record load time, API latency and error rate in LogRocket | Three metrics visible in dashboards | Member 4 | 2026-12-11 | PASS (three charts show data from test sessions, not real users; screenshots in docs/submission/screenshots; case study in docs/submission/LOGROCKET-CASE-STUDY.md) |

## Errors found and fixed

| Date | Problem | Fix |
|------|---------|-----|
| 2026-11-28 | Draft tests used `assertSessionHas` on the test case instead of the response | Chained the assertions on the response |
| 2026-12-12 | Checkout could not confirm after the seat-selection rewrite (no server hold) | Seat selection holds seats on the server again |
| 2026-12-12 | Bookings and admin events were saved only in the browser | Wired to the Laravel API |
| 2026-12-12 | Payroll generate/history/view routes returned 500 | Routed to the real controller methods |
| 2026-12-12 | Department budgets and event finance were browser-only | Moved to MySQL |
