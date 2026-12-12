# LogRocket case study – EventTix Academy

## Goal
Record three frontend metrics in LogRocket and read them in one dashboard: page load time, API latency and error rate (QA row M15).

## What was set up
- **LogRocket SDK in the Angular app** (`src/app/core/monitoring/monitoring.service.ts`).
- **Page load:** on every route change the app sends a `page_load` event with the path and time in milliseconds. The first load is marked `initial`, later routes are marked `route`.
- **API latency:** an HTTP interceptor sends an `api_latency` event for each API call with method, path, status and time.
- **Errors:** a `client_error` event is sent for script errors and for API calls that fail (status 0 or 500 and above).
- **Privacy:** request and response headers and bodies are removed before sending, and form inputs are masked. Paths are cleaned (query strings removed, ids replaced with `:id`) so similar calls group together.
- **Dashboard:** "eventtix dashboard" with three charts, all set to *last week, by hour*.

## What the dashboard shows
| Chart | Measure | Peak in the week |
|---|---|---|
| Page load time (Navigation Complete) | Average DOM Complete time | **612 ms** |
| API requests | Count of `api_latency` events | **48 events in one hour** |
| Client errors | Count of `client_error` events | **7 events in one hour** |

All three charts are flat at zero from 6 to 10 December and rise together on 10 December, the day the app was exercised during testing. On the 6 December point the tooltip reads 0, so the charts show real activity and not a default value.

## What we learned
- **Page load:** the slowest average was 612 ms, a single spike. It then returned to zero. With this little traffic, one slow first load moves the average a lot.
- **API traffic:** 48 calls in the busiest hour is the volume of a test session, not real users.
- **Errors:** 7 client errors in the busiest hour. They happened in the same window as the API traffic. Because failed API calls are also counted as `client_error`, some of these may be API failures from testing and not script bugs. The charts alone do not say which.

## Limits
- The data comes from our own testing, so it shows that the three metrics are collected and displayed, not how the app performs for real users.
- The API chart counts events. It does not show how long each call took, although the time is stored on each event and could be charted as an average.
- Page load is measured with the Navigation Complete event, which reflects the first load of the app and route changes inside it.

## Screenshots
In `docs/submission/screenshots/`:
`M4-logrocket-dashboard.jpg`, `M4-logrocket-page-load-time.jpg`, `M4-logrocket-api-latency.jpg`, `M4-logrocket-client-errors.jpg`.
