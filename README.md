# EventTix Academy

> **Milestone 2 (final):** the app is a full stack: Angular front end, Laravel REST API and MySQL database, with LogRocket monitoring. To run it, see [docs/submission/DRIVE-README.md](docs/submission/DRIVE-README.md). PHP 8.4 is required. The status notes below describe the earlier browser-only Milestone 1 build and are kept for history.

## Integrated development status

The `develop` branch combines Member 1 foundation/authentication, Member 2 events/ticket booking, Member 3 finance pages, and Member 4 storage, responsive/animation utilities and testing setup.

- Ready: responsive home/navigation, signup/login, roles and guards, profiles/pictures, mock card labels, preferences and basic storage.
- Integrated: event catalogue/details, seat selection, account-scoped mock checkout/ticket history, admin event editing, student fees/invoice payments, staff payroll/monthly JSON reports, event finance/charts, shared storage, responsive/animation utilities, and `npm run test:ci`. Finance pages are available to admin/accounting users through the Accounting navigation entry.
- Added locally on 18 November: scannable ticket QR references, downloadable HTML invoices (print to PDF), browser-local seat reservations, persistent event/fees/payroll/finance data, linked ticket revenue, student fee detail dialogs, and a Gemini AI chatbot (requires a server-side API key).
- Scope: this is a browser-only classroom demo. Data is shared only within the same browser profile and origin. The chatbot uses Google Gemini through a local Node backend. Team report and submission details still require the team’s input.
- See [completion notes](docs/FEATURE-COMPLETION.md) for data keys, validation and limitations.
- Authentication is a frontend classroom mock. The sign-in is kept per tab in sessionStorage (account id or demo role only), so refresh keeps you signed in; closing the tab or logging out ends it. Persistent demo accounts remain in localStorage. Do not enter real payment details.

For AI chat, set `GEMINI_API_KEY` in the private `.env` file; see [Gemini setup](docs/GEMINI-CHAT.md). `npm start` runs Angular and the chat backend together.

Run `npm ci`, then `npm start`; build with `npm run build`; test with `npm run test:ci` (Chrome required).

See [Member 1 handoff](docs/MEMBER1-INTEGRATION.md) and [team integration notes](docs/TEAM-INTEGRATION.md).

EasyWeb | GIU Web Programming — ICS 511 | Topic 15

EventTix Academy is a web application designed to help an academy manage events, ticket sales, student course fees, staff payroll, and event finances.

The platform brings together event discovery, student discounts, digital tickets, and administrative management in one application.

Project Overview

EventTix Academy supports three main event categories:

* Conferences
* Concerts
* Workshops

The application is designed for different user roles, including students, administrators, and accounting staff.

Main Features

1. User Management

* User registration and login
* User profiles
* Role-based access control
* Protected routes

2. Event Management

* Browse available events
* View event information
* Manage event details
* Manage ticket prices and available seats

3. Ticket Management

* Purchase event tickets
* Apply student discounts
* View ticket purchase history
* Generate digital tickets with QR codes
* View ticket invoices

4. Student Course Fees

* View course fees
* Track payments
* Monitor outstanding balances

5. Staff Payroll

* Manage event staff information
* Assign event-based allowances
* Track payroll payments

6. Financial Management

* Track ticket revenue
* Manage sponsorship income
* Record event expenses
* Calculate event profit
* Display financial charts

7. Additional Features

* Responsive user interface
* Animations and visual effects
* AI chatbot
* Browser storage integration

Note: These are the planned project features. Implementation and testing status should be verified before final submission.

Technologies

* Angular 20
* TypeScript
* HTML
* SCSS
* Angular Router
* Angular Reactive Forms
* Git and GitHub

Project Structure

src/
  app/
    core/
      auth/
      guards/
      models/
      services/
      storage/
    features/
      auth/
      home/
      profile/
      events/
      tickets/
      payroll/
      student-fees/
      budgets/
      chatbot/
    layout/
    shared/
      ui/
  styles.scss

Some directories may be populated as development progresses.

Installation

Prerequisites

* Node.js
* npm
* Angular CLI

Clone the repository

git clone https://github.com/nourmahran/eventtix-academy.git
cd eventtix-academy

The repository is private, so collaborators must have access.

Install dependencies

npm install

Start the development server

ng serve

Open:

http://localhost:4200/

Build

To create a production build:

ng build

Testing

To run the configured Angular unit tests:

ng test

Team — EasyWeb

Member	Responsibilities
Member 1	Project foundation, home page, authentication, profiles, routing, and access control
Member 2	Ticket purchases, QR tickets, invoices, student fees, and staff payroll
Member 3	Event management, budgets, financial charts, responsive styling, and animations
Member 4	AI chatbot, browser storage, quality assurance, and documentation

GitHub Workflow

The project uses Git branches for collaborative development.

* main — Stable project version
* develop — Shared development and integration branch
* feature/member1-foundation-auth
* feature/member2-events-tickets
* feature/member3-finance-payroll
* feature/member4-bonuses-ux

Feature branches are merged into develop through pull requests after review.

Academic Information

University: German International University (GIU)

Course: ICS 511 — Web Programming

Team: EasyWeb

Project Topic: 15 — EventTix: Academy Events and Ticket Store

Milestone: 1

Project Status

Under development. Features, bonuses, and tests will be verified before the final submission.

⸻

Developed by Team EasyWeb for GIU Web Programming.
