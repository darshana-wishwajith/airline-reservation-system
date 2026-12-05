# SkyTrust Airline Reservation System v1.0.0

First public release of SkyTrust, an airline reservation system built for the ICT 2308 Database Systems mini project. Passengers search flights, choose seats, pay, and manage their trips. Administrators run the flight schedule and reservations from a separate console. The rules that matter (seat uniqueness, pricing, refunds, audit history) are enforced inside MySQL, not only in the app.

**Live app:** https://airline-reservation-system-woad.vercel.app

## Highlights

- **Seat-by-seat booking** with a live cabin map (First, Business, Economy), checked baggage per seat, and prices worked out and stored by the database.
- **SkyTrust Wallet:** cancelling a seat refunds a share of what was paid into the passenger's wallet, by a clear refund policy. Wallet credit is spent at checkout on the next booking.
- **New boarding pass** with a scannable QR code, boarding times and a full payment receipt. It prints cleanly and downloads as a PDF.
- **Admin console** for the flight schedule, every reservation, route ranking and a booking audit log.

## For passengers

- **Accounts:** sign up with email (verification code) or Google, sign in, reset a forgotten password by one-time code, and edit your profile and password. Passport and mobile are collected before the first booking because they appear on the boarding pass.
- **Search flights** by origin, destination and date. Only upcoming flights with free seats are shown.
- **Choose seats** on a cabin map that matches the aircraft's real capacity. Book several seats in one go.
  - First Class (rows 1–2) +$350, Business (rows 3–7) +$150, Economy (rows 8 onward) at the base fare.
  - Airport & security fee: $35 per seat.
  - Baggage: 20 kg free per seat, $15 for each extra kg, up to 50 kg.
- **Checkout** shows the exact amount the server will charge. If someone takes your seat while you pay, you're told which seat and nothing is charged.
- **My trips:** upcoming, past and cancelled trips, each with seats and the amount paid. Cancel one seat or several at once. The cancel window shows how much will come back to your wallet before you confirm.
- **Wallet:** balance, total refunded and spent, a full transaction history, and the refund policy.

  | When you cancel | Refund to wallet |
  |---|---|
  | 7 days or more before departure | 100% |
  | 1 to 7 days before | 75% |
  | Less than 24 hours before | 50% |
  | Flight cancelled by SkyTrust | 100% |
  | After departure | 0% |

- **Pay with wallet:** "Use wallet balance" is on by default at checkout when you have credit. Any remainder goes on the card; if the wallet covers everything, no card is needed.
- **Boarding pass:** route, times, boarding group, boarding and gate-closing times, QR code, per-seat details and a receipt showing what was paid by wallet and by card. Print it or download the PDF.

## For administrators

- Separate admin sign-in (email/password or Google). Google sign-in works only for existing administrator accounts and never creates one.
- **Overview:** upcoming flights, average load factor, confirmed and cancelled seats, and booked revenue.
- **Flight schedule:** create, edit and delete flights. Flights that have bookings can't be deleted.
- **Reservations:** search every booking and cancel any confirmed seat. Admin cancellations always refund 100% to the passenger's wallet. Each cancel and delete asks for confirmation in a dialog that shows the booking or flight details and the refund amount.
- **Route ranking:** routes ranked by seats sold, with revenue.
- **Audit log:** every booking status change, written by the database.

## Database

- Nine tables normalised to 3NF, all on InnoDB, with documented reasons for the two stored derived values (`Flight.booked_seats`, `User.wallet_balance`).
- The account table is called `User`, because it holds both passengers and administrators (`role` column). Existing databases are renamed from `Passenger` automatically by `00_rename_user_table.sql`.
- **Integrity:** a seat can be confirmed only once per flight (unique index on a generated column), CHECK constraints on times, fares, charges, baggage and wallet balance, and foreign keys that keep booking history from being orphaned.
- **Views:** `vw_FlightAvailability`, `vw_PublicFlightSchedule` (safe for guests), `vw_RouteRanking` (`RANK()` window function).
- **Stored logic:** procedures `CancelBooking` and `CancelBookingWithRefund`; functions `CalculateBaggageFee`, `SeatCabinCode` and `RefundPercent`; triggers for seat counts, the audit log and wallet balance.
- **Transactions:** bookings lock the flight row, so two people can't buy the same seat. Each cancellation and its refund happen together or not at all.
- Details, including EXPLAIN output for the indexes, are in `docs/database-notes.md`.

## Security

- Passwords hashed with Werkzeug; JWTs in HttpOnly cookies with CSRF protection and silent session refresh.
- Rate limiting on sign-in and code endpoints.
- Role-based access: passenger and admin areas are separated on both the server and the client.
- All SQL is parameterised. Database TLS is supported through `DB_SSL_CA`.

## Deployment and upgrade notes

- Frontend on Vercel, backend on Azure App Service, database on Azure Database for MySQL. GitHub Actions builds and deploys on every push.
- Each deploy runs `00` (rename `Passenger` to `User`), `01` and `03` to `07`. They are safe to re-run and never wipe existing data. Migration `06` fills in prices for bookings made before this release, and `07` adds the wallet tables and refund policy.
- New installs load `08_flight_schedule.sql` (90 flights, December 2026 to May 2027). `09_demo_accounts.sql` adds a demo passenger and admin account (sign-in details in `resources.txt`); the live site gets them through the manual reset workflow.
- The manual **Reset live data** workflow wipes all live accounts, flights, bookings and wallet history and reloads the flight schedule and demo accounts. It runs only when started by hand with a typed confirmation.
- To make someone an administrator: `UPDATE User SET role = 'ADMIN' WHERE email = '<their email>';`
- Run locally with `docker compose up --build` (see `README.md` and `resources.txt`).

## Known limitations

- Payments are a demo: no card is ever charged.
- Admins can cancel bookings on flights that have already departed, and those still refund 100%.
- The frontend bundle is over 500 KB, so first load is slower than it could be. Code splitting is planned.
