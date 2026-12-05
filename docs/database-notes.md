# Database design notes (ICT 2308)

MySQL 8.0, every table `ENGINE=InnoDB`. The database is built by five scripts in `database/`:

| Script | Contents |
|---|---|
| `01_schema.sql` | The 9 tables with their keys, constraints and indexes |
| `02_seed.sql` | Reference data: airports, aircraft, cabin classes, refund policy |
| `03_logic.sql` | Views, functions, stored procedures and triggers |
| `04_flight_schedule.sql` | Demo data: 90 flights |
| `05_demo_accounts.sql` | Demo data: one passenger and one admin account |

The user table is called **`User`** because it holds both passengers and administrators (`role` column). `Booking.passenger_id` and `Wallet_Transaction.passenger_id` point to it; they keep the name `passenger_id` because they always refer to the person travelling or paying.

## 1. Entities and relationships

| Table | Primary key | Purpose | Relationships |
|---|---|---|---|
| `Airport` | `code` (IATA, e.g. `CMB`) | Airport name and city | 1:N to `Flight` twice (origin, destination) |
| `Aircraft` | `id` | Model and seating `capacity` | 1:N to `Flight` |
| `User` | `id` | Every account: profile, login data, `role` (PASSENGER / ADMIN), `wallet_balance` | 1:N to `Booking`, 1:N to `Wallet_Transaction` |
| `Flight` | `id` | One scheduled departure: route, aircraft, times, fare, live `booked_seats` | N:1 `Airport` ×2, N:1 `Aircraft`, 1:N `Booking` |
| `Booking` | `id` | One seat held by one passenger on one flight, with status and the price charged for it | Junction resolving User **M:N** Flight; N:1 `Cabin_Class` |
| `Cabin_Class` | `code` (`FIRST`, `BUSINESS`, `ECONOMY`) | Seat rows of each cabin, its upgrade price and boarding group | 1:N to `Booking` |
| `Booking_Audit_Log` | `id` | History of booking status changes | N:1 `Booking` |
| `Refund_Policy` | `id` (`min_hours_before` UNIQUE) | Refund percent by notice given before departure | Looked up by `RefundPercent()` |
| `Wallet_Transaction` | `id` | Ledger of wallet credits (`REFUND`, +) and debits (`PAYMENT`, -) | N:1 `User`, N:1 `Booking` (nullable) |

### ER diagram

```mermaid
erDiagram
    Airport ||--o{ Flight : "origin_code"
    Airport ||--o{ Flight : "destination_code"
    Aircraft ||--o{ Flight : "aircraft_id"
    User ||--o{ Booking : "passenger_id"
    Flight ||--o{ Booking : "flight_id"
    Cabin_Class ||--o{ Booking : "cabin_code"
    Booking ||--o{ Booking_Audit_Log : "booking_id"
    User ||--o{ Wallet_Transaction : "passenger_id"
    Booking |o--o{ Wallet_Transaction : "booking_id (nullable)"

    Airport { varchar code PK
              varchar name
              varchar city }
    Aircraft { int id PK
               varchar model
               int capacity }
    User { int id PK
           varchar email UK
           varchar passport UK
           varchar mobile UK
           varchar first_name
           varchar last_name
           varchar password_hash
           enum role
           decimal wallet_balance }
    Flight { int id PK
             int aircraft_id FK
             varchar origin_code FK
             varchar destination_code FK
             datetime departure_time
             datetime arrival_time
             decimal base_fare
             int booked_seats }
    Booking { int id PK
              int flight_id FK
              int passenger_id FK
              varchar seat_no
              enum status
              varchar cabin_code FK
              decimal fare
              decimal cabin_surcharge
              decimal service_fee
              int baggage_kg
              decimal baggage_fee
              decimal total_price "generated"
              varchar active_seat "generated" }
    Cabin_Class { varchar code PK
                  varchar name
                  int first_row
                  int last_row
                  decimal surcharge
                  int boarding_group }
    Booking_Audit_Log { int id PK
                        int booking_id FK
                        varchar old_status
                        varchar new_status
                        timestamp changed_at }
    Refund_Policy { int id PK
                    int min_hours_before UK
                    decimal refund_percent
                    varchar label }
    Wallet_Transaction { int id PK
                         int passenger_id FK
                         int booking_id FK
                         enum type
                         decimal amount
                         varchar description
                         timestamp created_at }
```

`Refund_Policy` has no foreign keys: `RefundPercent()` looks up the row for the time left before departure. The Workbench export `database/ER Diagram.png` (model `ER_Diagram.mwb`) shows the same nine tables.

## 2. Normalization to 3NF

**1NF.** Every column holds one atomic value.
- A multi-seat reservation is stored as one `Booking` row per seat, not as a list column.
- There are no repeating groups (e.g. no `seat1, seat2`).

**2NF.** Every table has a single-column surrogate or natural key, so no partial dependencies are possible.
- In `Booking`, seat, status and date depend on the whole `id`.
- The natural candidate key `(flight_id, active_seat)` is enforced by a UNIQUE index.

**3NF.** Each non-key attribute depends only on its table's key.

| Removed transitive dependency | Where it lives instead |
|---|---|
| `Flight → origin_code → city, airport name` | `Airport`. Flight stores only the code. |
| `Flight → aircraft_id → model, capacity` | `Aircraft`. Remaining seats are *computed* in `vw_FlightAvailability` (`capacity - booked_seats`), not stored. |
| `Booking → passenger_id → name, email, passport` | `User`. Personal data is stored exactly once. |
| `Booking → flight_id → route, times, fare` | `Flight`. |

Two deliberate, documented exceptions:
- **`Flight.booked_seats`** is a controlled derived counter.
  - It is kept consistent only by the `trg_AfterBookingInsert` trigger and the `CancelBooking` procedure.
  - Booking queries can then lock and read one row (`SELECT … FOR UPDATE`) instead of counting every booking under lock.
- **`Booking.active_seat`** is a `STORED` generated column: `IF(status='CONFIRMED', seat_no, NULL)`.
  - The database computes it, so it can never disagree with `status`.
  - It exists only to back the unique index.

Prices on `Booking` (`fare`, `cabin_surcharge`, `service_fee`, `baggage_kg`, `baggage_fee`, `cabin_code`) are **not** a 3NF violation:
- They record what was sold and charged at booking time. `Flight.base_fare` and `Cabin_Class.surcharge` can change later, but an issued ticket must keep its price, so these values depend on the booking itself (its key), not on the current flight or cabin row.
- `total_price` is a `STORED` generated column (`fare + cabin_surcharge + service_fee + baggage_fee`), so the total can never disagree with its parts.

**`User.wallet_balance`** is a second controlled derived value: it always equals `SUM(Wallet_Transaction.amount)` for that passenger.
- Only the `trg_AfterWalletTransactionInsert` trigger changes it, so it can't drift from the ledger.
- Checkout reads one locked row (`SELECT … FOR UPDATE`) instead of summing the whole ledger.

## 3. Integrity constraints

| Rule | Constraint |
|---|---|
| Arrival after departure | `CONSTRAINT chk_flight_times CHECK (arrival_time > departure_time)` |
| Origin ≠ destination | `CONSTRAINT chk_diff_airports CHECK (origin_code != destination_code)` |
| Positive fare / capacity / counter | `CHECK (base_fare > 0)`, `CHECK (capacity > 0)`, `CHECK (booked_seats >= 0)` |
| Unique user identity | `UNIQUE` on `User.email`, `passport`, `mobile`, `google_sub` |
| A seat is confirmed at most once per flight | `UNIQUE INDEX uq_booking_active_seat (flight_id, active_seat)` (NULLs for cancelled rows don't collide) |
| Booking history is never orphaned | `Booking.flight_id` / `passenger_id` `ON DELETE RESTRICT` |
| Valid status values | `ENUM('CONFIRMED','CANCELLED')`, `role ENUM('PASSENGER','ADMIN')` |
| Charges can't be negative; baggage is 0–50 kg | `chk_booking_charges`, `chk_booking_baggage` on `Booking` |
| Every booked seat belongs to a real cabin | `fk_booking_cabin`: `Booking.cabin_code → Cabin_Class.code` |
| Cabin rows are valid | `chk_cabin_rows CHECK (first_row >= 1 AND last_row >= first_row)`, `chk_cabin_surcharge CHECK (surcharge >= 0)` |
| A wallet can't be overspent | `chk_wallet_non_negative CHECK (wallet_balance >= 0)`. A payment larger than the balance fails with error 3819 and the booking rolls back. |
| Refunds add money, payments take it out | `chk_wallet_tx_sign CHECK ((type='REFUND' AND amount > 0) OR (type='PAYMENT' AND amount < 0))` |
| Refund percent is 0–100, one rule per notice period | `chk_refund_percent`, `UNIQUE (min_hours_before)` |
| Wallet history outlives a passenger's bookings | `Wallet_Transaction.passenger_id → User ON DELETE RESTRICT`; `booking_id ON DELETE SET NULL` |

## 4. Views

| View | Used by | What it shows |
|---|---|---|
| `vw_FlightAvailability` | `GET /api/flights/<id>` (seat map), admin flight table | 4-table join (Flight, Aircraft, Airport ×2) with computed `remaining_seats` |
| `vw_PublicFlightSchedule` | `GET /api/flights`, `GET /api/search` | Security view for guests: only upcoming flights (`departure_time > NOW()`), no internal inventory columns (`aircraft_id`, `booked_seats`) |
| `vw_RouteRanking` | Admin → Route ranking | `LEFT JOIN` + `GROUP BY` route with `RANK() OVER (ORDER BY COUNT(b.id) DESC)` and revenue `SUM(b.total_price)`. Routes with zero bookings are still listed. |

## 5. Stored procedures, functions, triggers

- **`CancelBooking(p_booking_id)`:**
  - Sets the booking to `CANCELLED` and decrements `Flight.booked_seats`, only if the booking was `CONFIRMED`.
  - Called once per seat by `POST /api/cancel-booking` and `POST /api/admin/cancel-booking`, inside one transaction.
- **`CalculateBaggageFee(weight_kg)`:** a `DETERMINISTIC` function. Up to 20 kg is free, and each extra kg costs $15. `POST /api/create-booking` uses it to price each seat's checked baggage (also exposed as `POST /api/baggage-fee`).
- **`SeatCabinCode(seat)`:** a `READS SQL DATA` function. Maps a seat label such as `12A` to its cabin using the row ranges in `Cabin_Class`. `create-booking` joins it with `Cabin_Class` to price each seat, so the cabin rules live in one place.
- **`trg_AfterBookingInsert`:** `AFTER INSERT ON Booking`. Increments `booked_seats` for a confirmed booking.
- **`trg_AfterBookingUpdate`:** `AFTER UPDATE ON Booking`. Writes a `Booking_Audit_Log` row whenever the status changes. The application never writes audit rows itself.
- **`RefundPercent(departure)`:** a `READS SQL DATA` function. Returns the `Refund_Policy` percent for the hours left before departure (0 once the flight has left). Default policy: 100% at 7 days or more, 75% at 1–7 days, 50% under 24 hours.
- **`CancelBookingWithRefund(p_booking_id, p_by_airline, OUT p_refund)`:**
  - Locks the booking, calls `CancelBooking`, then credits `total_price × percent` to the wallet as a `REFUND` ledger row.
  - `p_by_airline = TRUE` (admin cancellation) always refunds 100%.
  - Used by both cancel endpoints, so a seat is never cancelled without its refund (same transaction).
- **`trg_AfterWalletTransactionInsert`:** `AFTER INSERT ON Wallet_Transaction`. Adds the signed amount to `User.wallet_balance`.

## 6. Transactions and concurrency

`POST /api/create-booking` runs these steps:

```
start_transaction()
SELECT … FROM Flight JOIN Aircraft … WHERE f.id = %s FOR UPDATE   -- row lock serialises bookers
  → reject: departed flight / seat not on this aircraft / not enough seats
SELECT seat_no FROM Booking WHERE flight_id = %s AND status='CONFIRMED' AND seat_no IN (…) FOR UPDATE
  → reject with 409 + taken_seats
INSERT INTO Booking … (one row per seat; trigger updates booked_seats)
-- use_wallet: passenger row was read FOR UPDATE; one PAYMENT row per seat,
-- trigger lowers wallet_balance, chk_wallet_non_negative guards overspend
INSERT INTO Wallet_Transaction … (type='PAYMENT', amount < 0)
commit()          -- any error → rollback(), nothing is half-booked
```

The local test fired two simultaneous requests for the same seat. One got `201 Created` and the other got `409 Conflict`. If application checks were ever bypassed, `uq_booking_active_seat` makes InnoDB reject the second insert (error 1062).

## 7. Indexes and EXPLAIN evidence

Indexes:
- `idx_flight_departure (Flight.departure_time)`
- `idx_passenger_email (User.email)`
- `uq_booking_active_seat (Booking.flight_id, active_seat)`

The plans below were captured on MySQL 8.0.46 on the demo data (90 flights, 2 users), after `ANALYZE TABLE` so the row estimates are current. The "without" rows use `IGNORE INDEX` on the same query.

**Flight search by departure time** (February 2027: 10 of the 90 flights)

| | type | key | rows examined |
|---|---|---|---|
| Without index | `ALL` (full table scan) | – | 90 |
| With `idx_flight_departure` | `range` | `idx_flight_departure` | 10 |

**User lookup by email (login)**

| | type | key | rows examined |
|---|---|---|---|
| Without index | `ALL` (full table scan) | – | 2 |
| With index | `const` | `email` (UNIQUE) | 1 |

**Seat collision check**: `WHERE flight_id = 1 AND active_seat = '12A'` is resolved through `uq_booking_active_seat` (`const` lookup, at most 1 row).

The UNIQUE constraint on `User.email` already creates a B-tree index, so MySQL chooses it over `idx_passenger_email`. The extra index is redundant and could be dropped. The demo data is small, so the email saving looks minor; the gap grows with table size, because a full scan is O(n) while a B-tree lookup is O(log n).

Commands used (`mysql -t ars_db`):

```sql
ANALYZE TABLE Flight, User, Booking;
EXPLAIN SELECT * FROM Flight IGNORE INDEX (idx_flight_departure)
        WHERE departure_time BETWEEN '2027-02-01' AND '2027-02-28';
EXPLAIN SELECT * FROM Flight WHERE departure_time BETWEEN '2027-02-01' AND '2027-02-28';
EXPLAIN SELECT * FROM User IGNORE INDEX (idx_passenger_email, email) WHERE email = 'passenger@example.com';
EXPLAIN SELECT * FROM User WHERE email = 'passenger@example.com';
EXPLAIN SELECT seat_no FROM Booking WHERE flight_id = 1 AND active_seat = '12A';
```

## 8. Security

- Every query uses `%s` placeholders. The only dynamic SQL builds a list of `%s` placeholders, never values.
- Passwords are hashed with Werkzeug (`generate_password_hash`). One-time codes are stored as HMAC hashes with expiry and an attempt limit.
- JWTs travel in HttpOnly cookies with CSRF double-submit protection. Rate limits apply to the auth endpoints.
- Admin routes check `User.role = 'ADMIN'` in the database on every request.
- Database transport: Azure enforces `require_secure_transport`. Setting `DB_SSL_CA` makes the client verify the server certificate.
