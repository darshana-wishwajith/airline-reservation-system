# Database design notes (ICT 2308)

MySQL 8.0, every table `ENGINE=InnoDB`. Scripts: `database/01_schema.sql` to `05_integrity_admin.sql`. ER diagram: `database/ER Diagram.png` (MySQL Workbench model `ER_Diagram_v2.mwb`).

## 1. Entities and relationships

| Table | Primary key | Purpose | Relationships |
|---|---|---|---|
| `Airport` | `code` (IATA, e.g. `CMB`) | Airport name and city | 1:N to `Flight` twice (origin, destination) |
| `Aircraft` | `id` | Model and seating `capacity` | 1:N to `Flight` |
| `Passenger` | `id` | Traveller profile, login data, `role` (PASSENGER / ADMIN) | 1:N to `Booking` |
| `Flight` | `id` | One scheduled departure: route, aircraft, times, fare, live `booked_seats` | N:1 `Airport` ×2, N:1 `Aircraft`, 1:N `Booking` |
| `Booking` | `id` | One seat held by one passenger on one flight, with status | Junction resolving Passenger **M:N** Flight |
| `Booking_Audit_Log` | `id` | History of booking status changes | N:1 `Booking` |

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
| `Booking → passenger_id → name, email, passport` | `Passenger`. Personal data is stored exactly once. |
| `Booking → flight_id → route, times, fare` | `Flight`. |

Two deliberate, documented exceptions:
- **`Flight.booked_seats`** is a controlled derived counter.
  - It is kept consistent only by the `trg_AfterBookingInsert` trigger and the `CancelBooking` procedure.
  - Booking queries can then lock and read one row (`SELECT … FOR UPDATE`) instead of counting every booking under lock.
- **`Booking.active_seat`** is a `STORED` generated column: `IF(status='CONFIRMED', seat_no, NULL)`.
  - The database computes it, so it can never disagree with `status`.
  - It exists only to back the unique index.

## 3. Integrity constraints

| Rule | Constraint |
|---|---|
| Arrival after departure | `CONSTRAINT chk_flight_times CHECK (arrival_time > departure_time)` |
| Origin ≠ destination | `CONSTRAINT chk_diff_airports CHECK (origin_code != destination_code)` |
| Positive fare / capacity / counter | `CHECK (base_fare > 0)`, `CHECK (capacity > 0)`, `CHECK (booked_seats >= 0)` |
| Unique traveller identity | `UNIQUE` on `Passenger.email`, `passport`, `mobile`, `google_sub` |
| A seat is confirmed at most once per flight | `UNIQUE INDEX uq_booking_active_seat (flight_id, active_seat)` (NULLs for cancelled rows don't collide) |
| Booking history is never orphaned | `Booking.flight_id` / `passenger_id` `ON DELETE RESTRICT` |
| Valid status values | `ENUM('CONFIRMED','CANCELLED')`, `role ENUM('PASSENGER','ADMIN')` |

## 4. Views

| View | Used by | What it shows |
|---|---|---|
| `vw_FlightAvailability` | `GET /api/flights/<id>` (seat map), admin flight table | 4-table join (Flight, Aircraft, Airport ×2) with computed `remaining_seats` |
| `vw_PublicFlightSchedule` | `GET /api/flights`, `GET /api/search` | Security view for guests: only upcoming flights (`departure_time > NOW()`), no internal inventory columns (`aircraft_id`, `booked_seats`) |
| `vw_RouteRanking` | Admin → Route ranking | `LEFT JOIN` + `GROUP BY` route with `RANK() OVER (ORDER BY COUNT(b.id) DESC)`. Routes with zero bookings are still listed. |

## 5. Stored procedure, function, triggers

- **`CancelBooking(p_booking_id)`:**
  - Sets the booking to `CANCELLED` and decrements `Flight.booked_seats`, only if the booking was `CONFIRMED`.
  - Called once per seat by `POST /api/cancel-booking` and `POST /api/admin/cancel-booking`, inside one transaction.
- **`CalculateBaggageFee(weight_kg)`:** a `DETERMINISTIC` function. Up to 20 kg is free, and each extra kg costs $15. It is called by `POST /api/baggage-fee`, which powers the baggage calculator.
- **`trg_AfterBookingInsert`:** `AFTER INSERT ON Booking`. Increments `booked_seats` for a confirmed booking.
- **`trg_AfterBookingUpdate`:** `AFTER UPDATE ON Booking`. Writes a `Booking_Audit_Log` row whenever the status changes. The application never writes audit rows itself.

## 6. Transactions and concurrency

`POST /api/create-booking` runs these steps:

```
start_transaction()
SELECT … FROM Flight JOIN Aircraft … WHERE f.id = %s FOR UPDATE   -- row lock serialises bookers
  → reject: departed flight / seat not on this aircraft / not enough seats
SELECT seat_no FROM Booking WHERE flight_id = %s AND status='CONFIRMED' AND seat_no IN (…) FOR UPDATE
  → reject with 409 + taken_seats
INSERT INTO Booking … (one row per seat; trigger updates booked_seats)
commit()          -- any error → rollback(), nothing is half-booked
```

The local test fired two simultaneous requests for the same seat. One got `201 Created` and the other got `409 Conflict`. If application checks were ever bypassed, `uq_booking_active_seat` makes InnoDB reject the second insert (error 1062).

## 7. Indexes and EXPLAIN evidence

Indexes:
- `idx_flight_departure (Flight.departure_time)`
- `idx_passenger_email (Passenger.email)`
- `uq_booking_active_seat (Booking.flight_id, active_seat)`

The plans below were captured on MySQL 8.0.46 (local Docker DB: 12 flights, 35 passengers). The "without" rows use `IGNORE INDEX` on the same query.

**Flight search by departure time**

| | type | key | rows examined |
|---|---|---|---|
| Without index | `ALL` (full table scan) | – | 12 |
| With `idx_flight_departure` | `range` | `idx_flight_departure` | 1 |

**Passenger lookup by email (login)**

| | type | key | rows examined |
|---|---|---|---|
| Without index | `ALL` (full table scan) | – | 35 |
| With index | `const` | `email` (UNIQUE) | 1 |

**Seat collision check**: `WHERE flight_id = 1 AND active_seat = '12A'` gives `const` on `uq_booking_active_seat`, 1 row.

The UNIQUE constraint on `Passenger.email` already creates a B-tree index, so MySQL chooses it over `idx_passenger_email`. The extra index is redundant and could be dropped. The scan reduction grows with table size: a full scan is O(n), while a B-tree lookup is O(log n).

Commands used (`mysql -t ars_db`):

```sql
EXPLAIN SELECT * FROM Flight IGNORE INDEX (idx_flight_departure)
        WHERE departure_time BETWEEN '2027-09-01' AND '2027-09-30';
EXPLAIN SELECT * FROM Flight WHERE departure_time BETWEEN '2027-09-01' AND '2027-09-30';
EXPLAIN SELECT * FROM Passenger IGNORE INDEX (idx_passenger_email, email) WHERE email = 'john.doe@example.com';
EXPLAIN SELECT * FROM Passenger WHERE email = 'john.doe@example.com';
EXPLAIN SELECT seat_no FROM Booking WHERE flight_id = 1 AND active_seat = '12A';
```

## 8. Security

- Every query uses `%s` placeholders. The only dynamic SQL builds a list of `%s` placeholders, never values.
- Passwords are hashed with Werkzeug (`generate_password_hash`). One-time codes are stored as HMAC hashes with expiry and an attempt limit.
- JWTs travel in HttpOnly cookies with CSRF double-submit protection. Rate limits apply to the auth endpoints.
- Admin routes check `Passenger.role = 'ADMIN'` in the database on every request.
- Database transport: Azure enforces `require_secure_transport`. Setting `DB_SSL_CA` makes the client verify the server certificate.
