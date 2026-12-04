# ✈️ SkyTrust: Airline Resevation System
![SkyTrust: Every seat, booked exactly once. Flight and seat booking engine built with React, Flask, MySQL and Docker](docs/thumbnail/thumbnail.png)

[![CI/CD Deployment](https://github.com/darshana-wishwajith/airline-reservation-system/actions/workflows/docker-build.yml/badge.svg)](https://github.com/darshana-wishwajith/airline-reservation-system/actions)
[![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat&logo=python&logoColor=white)](https://www.python.org/)
[![Flask](https://img.shields.io/badge/Flask-3.0-000000?style=flat&logo=flask&logoColor=white)](https://flask.palletsprojects.com/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react&logoColor=black)](https://react.dev/)
[![MySQL](https://img.shields.io/badge/MySQL-8.0%20InnoDB-4479A1?style=flat&logo=mysql&logoColor=white)](https://www.mysql.com/)
[![Docker](https://img.shields.io/badge/Docker-Containerized-2496ED?style=flat&logo=docker&logoColor=white)](https://www.docker.com/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

ICT 2308 Database Systems mini project. A database-centric 3-tier web application for searching flights, reserving seats and managing bookings. Integrity rules, seat inventory, cancellations and auditing are enforced inside **MySQL 8.0 (InnoDB)**.

---

## Features

| Area | What it does |
|---|---|
| **Guests** | Browse and search upcoming flights by origin/destination, check the baggage fee calculator |
| **Passengers** | Sign up (email verification or Google), book up to 6 seats on a real seat map, view boarding passes, cancel seats, edit profile, change password |
| **Administrators** | Create / edit / delete flights, view every reservation and cancel any of them, route popularity ranking, booking audit log |

**Full CRUD in the UI:**
- **Create:** bookings, flights (admin), accounts.
- **Read:** schedule, seat map, tickets, dashboards.
- **Update:** profile, password, flight schedule (admin).
- **Delete:** cancel bookings, delete flights (admin).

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
        Tables[(3NF tables: Airport, Aircraft, Passenger,<br/>Flight, Booking, Booking_Audit_Log)]
        Views[Views: vw_FlightAvailability,<br/>vw_PublicFlightSchedule, vw_RouteRanking]
        Logic[Procedure CancelBooking, function CalculateBaggageFee,<br/>triggers trg_AfterBookingInsert / trg_AfterBookingUpdate]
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
- **CI/CD:** GitHub Actions (`.github/workflows/docker-build.yml`) applies the idempotent SQL scripts to Azure MySQL, then builds and pushes the backend image.

## Database objects

| Script | Contents |
|---|---|
| `database/01_schema.sql` | Tables, PK/FK, `UNIQUE`, `NOT NULL`, `CHECK` (`arrival_time > departure_time`, `origin_code != destination_code`, `base_fare > 0`, `capacity > 0`) |
| `database/02_seed.sql` | Sample airports, aircraft, passengers, flights and bookings (loaded only into an empty DB) |
| `database/03_logic.sql` | Views, `CancelBooking` procedure, `CalculateBaggageFee` function, `trg_AfterBookingInsert`, B-tree indexes |
| `database/04_auth_migration.sql` | Google sign-in, email verification, hashed one-time codes, token revocation |
| `database/05_integrity_admin.sql` | One confirmed booking per seat (`UNIQUE (flight_id, active_seat)`), `Booking_Audit_Log` + `trg_AfterBookingUpdate`, `Passenger.role` |
| `database/06_booking_pricing.sql` | `Cabin_Class` table, `SeatCabinCode()` function, per-seat charges on `Booking` (fare, cabin upgrade, fee, baggage, generated `total_price`) |
| `database/07_wallet_refunds.sql` | `Refund_Policy` and `Wallet_Transaction` tables, `Passenger.wallet_balance`, balance trigger, `RefundPercent()` function, `CancelBookingWithRefund` procedure |

Normalization notes, every view/procedure/trigger and the `EXPLAIN` index evidence are in [docs/database-notes.md](docs/database-notes.md).

## Concurrency and integrity

Booking a seat (`POST /api/create-booking`) follows these steps:
1. `start_transaction()`.
2. `SELECT … FROM Flight … FOR UPDATE` locks the flight row, so concurrent bookings of the same flight queue up.
3. Reject departed flights, unknown seat labels, duplicate seats and sold-out flights.
4. Check for seats already taken.
5. `INSERT` the bookings. The `AFTER INSERT` trigger increments `Flight.booked_seats`.
6. `commit()`, or `rollback()` on any error.

The `uq_booking_active_seat` unique index is the last line of defence: even code that skips the checks cannot confirm the same seat twice.

## Running locally

Requirements: Docker Desktop (see [resources.txt](resources.txt) for every dependency).

```bash
cp .env.example .env          # optional: Google sign-in + SMTP settings
docker compose up --build
```

- Frontend: http://localhost:5173
- API: http://localhost:5000/api/flights
- MySQL: `localhost:3307`, user `root`

The SQL scripts run automatically on the first start of a fresh volume. Without SMTP settings, email verification codes are printed in `docker compose logs backend`.

### Making an administrator

Sign up normally, then promote the account:

```sql
UPDATE Passenger SET role = 'ADMIN' WHERE email = 'you@example.com';
```

Sign out and back in. **Admin** appears in the header and opens `/admin`.

## API overview

| Method | Path | Access |
|---|---|---|
| GET | `/api/flights`, `/api/search?origin=&destination=` | Public (upcoming flights only) |
| GET | `/api/flights/<id>` | Public (flight + occupied seats) |
| POST | `/api/baggage-fee` | Public (`CalculateBaggageFee()`) |
| POST | `/api/create-booking` | Passenger |
| GET | `/api/my-bookings`, `/api/view-ticket/<flight_id>` | Passenger |
| POST | `/api/cancel-booking` | Passenger (own, not departed) |
| * | `/api/auth/*` | Sign up, verify, login, Google, refresh, logout, profile, passwords |
| GET/POST/PUT/DELETE | `/api/admin/flights[/<id>]` | Admin |
| GET | `/api/admin/bookings`, `/api/admin/route-ranking`, `/api/admin/audit-log`, `/api/admin/meta` | Admin |
| POST | `/api/admin/cancel-booking` | Admin |

## Project structure

```
app.py               Flask app: flights, booking, tickets, cancellations
auth.py              Authentication blueprint + admin_required
admin.py             Admin blueprint: flight CRUD, bookings, analytics, audit
seats.py             3-3 cabin layout validation
db.py                MySQL connection (optional TLS CA via DB_SSL_CA)
database/            01-05 SQL scripts, ER diagram
frontend/            React SPA (pages/, routes/, components/, lib/)
docs/                Database notes for the report
resources.txt        Technologies and dependencies
```
