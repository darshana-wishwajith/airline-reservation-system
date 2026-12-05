# ✈️ SkyTrust: Airline Reservation System
![SkyTrust: Every seat, booked exactly once. Flight and seat booking engine built with React, Flask, MySQL and Docker](docs/thumbnail/thumbnail.png)

[![CI/CD Deployment](https://github.com/darshana-wishwajith/airline-reservation-system/actions/workflows/docker-build.yml/badge.svg)](https://github.com/darshana-wishwajith/airline-reservation-system/actions)
[![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat&logo=python&logoColor=white)](https://www.python.org/)
[![Flask](https://img.shields.io/badge/Flask-3.0-000000?style=flat&logo=flask&logoColor=white)](https://flask.palletsprojects.com/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react&logoColor=black)](https://react.dev/)
[![MySQL](https://img.shields.io/badge/MySQL-8.0%20InnoDB-4479A1?style=flat&logo=mysql&logoColor=white)](https://www.mysql.com/)
[![Docker](https://img.shields.io/badge/Docker-Containerized-2496ED?style=flat&logo=docker&logoColor=white)](https://www.docker.com/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

ICT 2308 Database Systems mini project. A database-centric 3-tier web application for searching flights, reserving and paying for seats, and managing bookings. Integrity rules, seat inventory, pricing, cancellations, refunds and auditing are enforced inside **MySQL 8.0 (InnoDB)**.

---

## Features

| Area | What it does |
|---|---|
| **Guests** | Browse and search upcoming flights by origin and destination, check the baggage fee calculator |
| **Passengers** | Sign up (email verification or Google). Book up to 6 seats on a real seat map with First / Business / Economy pricing and checked baggage. Pay by card, SkyTrust Wallet credit, or both. View, print or download the boarding pass (QR code, receipt). Cancel seats for a refund to the wallet. Edit profile, change password |
| **Administrators** | Separate admin sign-in (password or Google). Create / edit / delete flights, view every reservation and cancel any of them (100% refund to the passenger's wallet), route ranking with revenue, booking audit log |

**Full CRUD in the UI:**
- **Create:** accounts, bookings, flights (admin).
- **Read:** schedule, seat map, boarding pass, trips, wallet history, admin reports.
- **Update:** profile, password, flight schedule (admin).
- **Delete:** delete flights (admin); cancel bookings (soft delete: status becomes `CANCELLED`, so history is kept).

**Refund policy** (stored in the `Refund_Policy` table): 100% at 7 days or more before departure, 75% at 1–7 days, 50% under 24 hours, 0% after departure. Cancellations by SkyTrust always refund 100%.

## Architecture

```mermaid
graph TD
    subgraph Presentation [1. Presentation layer]
        SPA[React 19 + TypeScript SPA<br/>Tailwind CSS v4, TanStack Router]
    end
    subgraph Controller [2. Application layer]
        Flask[Python 3.12 Flask JSON API<br/>JWT cookies + CSRF, rate limiting]
        Driver[mysql-connector-python<br/>parameterized SQL, explicit transactions]
    end
    subgraph Data [3. Database layer - MySQL 8.0 InnoDB]
        Tables[(9 tables in 3NF: Airport, Aircraft, User, Flight,<br/>Booking, Cabin_Class, Booking_Audit_Log,<br/>Refund_Policy, Wallet_Transaction)]
        Views[Views: vw_FlightAvailability,<br/>vw_PublicFlightSchedule, vw_RouteRanking]
        Logic[Procedures: CancelBooking, CancelBookingWithRefund<br/>Functions: CalculateBaggageFee, SeatCabinCode, RefundPercent<br/>Triggers: booking insert / update, wallet transaction insert]
    end
    SPA <-->|HTTPS /api JSON| Flask
    Flask --> Driver
    Driver <-->|"%s placeholders"| Views
    Driver <--> Logic
    Views --> Tables
    Logic --> Tables
```

- **Local:** `docker compose` runs MySQL, the Flask API and the Vite dev server. Vite proxies `/api` to Flask.
- **Production:** the React app is hosted on Vercel, which rewrites `/api/*` to the Flask container on Azure App Service. The database is Azure Database for MySQL (TLS enforced).
- **CI/CD:** GitHub Actions (`.github/workflows/docker-build.yml`) applies the idempotent SQL scripts to Azure MySQL, then builds and pushes the backend image. A separate, manual workflow (`reset-live-data.yml`) wipes the live data and reloads the flight schedule and demo accounts; it needs a typed confirmation.

## Database objects

The `User` table holds both passengers and administrators (`User.role`), so it is called `User`. `Booking.passenger_id` and `Wallet_Transaction.passenger_id` point to it.

| Script | Contents |
|---|---|
| `database/00_rename_user_table.sql` | Renames an existing `Passenger` table to `User` (runs first; does nothing on a new database) |
| `database/01_schema.sql` | Tables, PK/FK, `UNIQUE`, `NOT NULL`, `CHECK` (`arrival_time > departure_time`, `origin_code != destination_code`, `base_fare > 0`, `capacity > 0`) |
| `database/02_seed.sql` | Reference data: airports and the aircraft fleet (loaded only into an empty DB) |
| `database/03_logic.sql` | Views, `CancelBooking` procedure, `CalculateBaggageFee` function, `trg_AfterBookingInsert`, B-tree indexes |
| `database/04_auth_migration.sql` | Google sign-in, email verification, hashed one-time codes, token revocation |
| `database/05_integrity_admin.sql` | One confirmed booking per seat (`UNIQUE (flight_id, active_seat)`), `Booking_Audit_Log` + `trg_AfterBookingUpdate`, `User.role` |
| `database/06_booking_pricing.sql` | `Cabin_Class` table, `SeatCabinCode()` function, per-seat charges on `Booking` (fare, cabin upgrade, fee, baggage, generated `total_price`) |
| `database/07_wallet_refunds.sql` | `Refund_Policy` and `Wallet_Transaction` tables, `User.wallet_balance`, balance trigger, `RefundPercent()` function, `CancelBookingWithRefund` procedure |
| `database/08_flight_schedule.sql` | 90 flights on 18 routes (Dec 2026 – May 2027), inserted only when the `Flight` table is empty |
| `database/09_demo_accounts.sql` | Demo passenger and admin accounts (fresh local installs, and live through the manual reset workflow) |
| `database/reset_demo_data.sql` | Manual only: deletes all passengers, flights, bookings, audit rows and wallet transactions; admin accounts are kept. Then run `08` (and `09` locally) |

Normalization notes, the ER diagram, every view/procedure/function/trigger and the `EXPLAIN` index evidence are in [docs/database-notes.md](docs/database-notes.md).

## Concurrency and integrity

Booking seats (`POST /api/create-booking`) is one transaction:
1. `start_transaction()`.
2. `SELECT … FROM Flight … FOR UPDATE` locks the flight row, so concurrent bookings of the same flight queue up.
3. Reject departed flights, unknown seat labels, duplicate seats and sold-out flights.
4. Check for seats already taken (409 with the taken seats).
5. Price each seat in SQL (`Cabin_Class`, `SeatCabinCode()`, `CalculateBaggageFee()`) and `INSERT` the bookings with their charges. The `AFTER INSERT` trigger increments `Flight.booked_seats`.
6. If paying with the wallet, insert `PAYMENT` rows into `Wallet_Transaction`. A trigger lowers `User.wallet_balance`, and `chk_wallet_non_negative` stops overspending.
7. `commit()`, or `rollback()` on any error.

Cancelling calls `CancelBookingWithRefund` per seat: the seat is released, the audit trigger logs it and the refund is credited to the wallet, all in the same transaction.

The `uq_booking_active_seat` unique index is the last line of defence: even code that skips the checks cannot confirm the same seat twice.

## Running locally

Requirements: Docker Desktop (see [resources.txt](resources.txt) for every dependency).

```bash
cp .env.example .env          # optional: Google sign-in + SMTP settings
docker compose up --build
```

- Frontend: http://localhost:5173 (admin console: http://localhost:5173/admin/login)
- API: http://localhost:5000/api/flights
- MySQL: `localhost:3307`, user `root`

The SQL scripts run automatically on the first start of a fresh volume, including the demo accounts and flight schedule. Their sign-in details are in [resources.txt](resources.txt). To start again from a clean database: `docker compose down -v`, then `docker compose up --build`.

Without SMTP settings, email verification codes for new sign-ups are printed in `docker compose logs backend`.

### Making another administrator

Sign up normally, then promote the account:

```sql
UPDATE User SET role = 'ADMIN' WHERE email = 'you@example.com';
```

Sign out and sign in again on `/admin/login`.

## API overview

| Method | Path | Access |
|---|---|---|
| GET | `/api/flights`, `/api/search?origin=&destination=` | Public (upcoming flights only) |
| GET | `/api/flights/<id>` | Public (flight, occupied seats, cabin prices) |
| POST | `/api/baggage-fee` | Public (`CalculateBaggageFee()`) |
| GET | `/api/refund-policy` | Public |
| POST | `/api/create-booking` | Passenger (optional `use_wallet`) |
| GET | `/api/my-bookings`, `/api/view-ticket/<flight_id>` | Passenger |
| POST | `/api/cancel-booking` | Passenger (own, not departed; refund to wallet) |
| GET | `/api/wallet` | Passenger (balance + transactions) |
| * | `/api/auth/*` | Sign up, verify, login, Google, refresh, logout, profile, passwords |
| POST | `/api/auth/admin/login`, `/api/auth/admin/google` | Admin sign-in |
| GET/POST/PUT/DELETE | `/api/admin/flights[/<id>]` | Admin |
| GET | `/api/admin/bookings`, `/api/admin/route-ranking`, `/api/admin/audit-log`, `/api/admin/meta` | Admin |
| POST | `/api/admin/cancel-booking` | Admin (100% refund) |

## Project structure

```
app.py               Flask app: flights, pricing, booking, tickets, cancellations, wallet
auth.py              Authentication blueprint + admin_required
admin.py             Admin blueprint: flight CRUD, bookings, analytics, audit
seats.py             3-3 cabin layout validation
db.py                MySQL connection (optional TLS CA via DB_SSL_CA)
database/            00-09 SQL scripts, reset script, ER diagram
frontend/            React SPA (pages/, routes/, components/, lib/)
docs/                Database notes, video script, release notes
resources.txt        Technologies, dependencies, demo logins
```
