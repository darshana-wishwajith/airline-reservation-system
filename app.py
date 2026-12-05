"""
SkyTrust Airline Reservation System - Flask backend (JSON API).

This file has the flight, booking, wallet and admin routes.
Sign-up, login and passwords are in auth.py. The database connection is in db.py.

Every query uses %s placeholders, so user input is never put directly into SQL.
Changes that touch more than one row run inside a transaction.
"""
import os
import re
import logging
from datetime import datetime
from decimal import Decimal, InvalidOperation

from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_jwt_extended import jwt_required, get_jwt_identity
from mysql.connector import Error, IntegrityError
from dotenv import load_dotenv

from db import get_db_connection
from auth import init_auth, admin_required

load_dotenv()

logging.basicConfig(level=logging.INFO)
log = logging.getLogger(__name__)

app = Flask(__name__)

# On the live site the React app calls /api through Vercel (same website), so
# CORS is only needed when the browser calls this server directly, as in local
# development. FRONTEND_ORIGINS is a comma-separated list of allowed websites.
FRONTEND_ORIGINS = [o.strip().rstrip("/") for o in os.environ.get("FRONTEND_ORIGINS", "http://localhost:5173").split(",") if o.strip().rstrip("/")]
CORS(app, supports_credentials=True, origins=FRONTEND_ORIGINS)

# Login cookies, rate limits and the /api/auth/* routes (see auth.py)
init_auth(app)


# ---------------------------------------------------------------------------
# Settings
# ---------------------------------------------------------------------------
MAX_SEATS_PER_BOOKING = 6

# A fixed fee added to every seat, and the baggage limits.
# The baggage price itself (20 kg free, then $15 per kg) is in the
# CalculateBaggageFee() SQL function.
SERVICE_FEE_PER_SEAT = Decimal("35.00")
FREE_BAGGAGE_KG = Decimal("20.00")
MAX_BAGGAGE_KG = 50

# Every aircraft has 6 seats per row (A B C | D E F). Seats are numbered row
# by row, so an aircraft with 150 seats has rows 1 to 25.
SEAT_COLUMNS = "ABCDEF"
SEAT_PATTERN = re.compile(r"^([1-9][0-9]{0,2})([A-F])$")

# MySQL error numbers that come from the table rules in 01_schema.sql
ER_DUPLICATE_ENTRY = 1062            # unique index (the seat is already confirmed)
ER_ROW_IS_REFERENCED = 1451          # foreign key: the flight still has bookings
ER_NO_REFERENCED_ROW = 1452          # foreign key: airport or aircraft does not exist
ER_CHECK_CONSTRAINT_VIOLATED = 3819  # a CHECK rule failed (times, airports, fare)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def db_error(context):
    """Write the real database error to the server log and send the browser a general message."""
    log.exception("Database error in %s", context)
    return jsonify({"error": "A server error occurred. Please try again."}), 500


def valid_seat(label, capacity):
    """True if a seat such as '12A' exists on an aircraft with this many seats."""
    match = SEAT_PATTERN.match(label or "")
    if not match:
        return False
    row, column = int(match.group(1)), match.group(2)
    seat_number = (row - 1) * len(SEAT_COLUMNS) + SEAT_COLUMNS.index(column) + 1
    return seat_number <= capacity


def is_id_list(value):
    """True if value is a list of 1 to 50 whole numbers (booking IDs)."""
    return (isinstance(value, list) and 0 < len(value) <= 50
            and all(isinstance(v, int) and not isinstance(v, bool) for v in value))


# ---------------------------------------------------------------------------
# Public flight routes (no login needed)
# ---------------------------------------------------------------------------

# All upcoming flights
@app.route('/api/flights', methods=['GET'])
def get_flights():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute('SELECT * FROM vw_PublicFlightSchedule ORDER BY departure_time;')
        return jsonify(cursor.fetchall()), 200
    except Error:
        return db_error('flights')
    finally:
        cursor.close()
        conn.close()


# One flight, with its taken seats and prices, for the seat map
@app.route('/api/flights/<int:flight_id>', methods=['GET'])
def get_flight(flight_id):
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            'SELECT *, (departure_time <= NOW()) AS departed FROM vw_FlightAvailability WHERE flight_id = %s',
            (flight_id,),
        )
        flight = cursor.fetchone()
        if not flight:
            return jsonify({'error': f'Flight {flight_id} was not found.'}), 404

        cursor.execute(
            "SELECT seat_no FROM Booking WHERE flight_id = %s AND status = 'CONFIRMED' ORDER BY seat_no",
            (flight_id,),
        )
        flight['occupied_seats'] = [row['seat_no'] for row in cursor.fetchall()]
        flight['departed'] = bool(flight['departed'])

        # The checkout page shows the same prices that create-booking charges
        cursor.execute('SELECT code, name, first_row, last_row, surcharge FROM Cabin_Class ORDER BY first_row')
        flight['pricing'] = {
            'cabins': [{**c, 'surcharge': float(c['surcharge'])} for c in cursor.fetchall()],
            'service_fee': float(SERVICE_FEE_PER_SEAT),
            'free_baggage_kg': float(FREE_BAGGAGE_KG),
            'max_baggage_kg': MAX_BAGGAGE_KG,
        }
        return jsonify(flight), 200
    except Error:
        return db_error('flight-detail')
    finally:
        cursor.close()
        conn.close()


# Search upcoming flights by airport code, e.g. /api/search?origin=CMB&destination=DXB
@app.route('/api/search', methods=['GET'])
def search_flights():
    origin = request.args.get('origin', '').strip().upper()
    destination = request.args.get('destination', '').strip().upper()

    query = 'SELECT * FROM vw_PublicFlightSchedule WHERE 1=1'
    params = []
    if origin:
        query += ' AND origin_code = %s'
        params.append(origin)
    if destination:
        query += ' AND destination_code = %s'
        params.append(destination)
    query += ' ORDER BY departure_time;'

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(query, tuple(params))
        return jsonify(cursor.fetchall()), 200
    except Error:
        return db_error('search')
    finally:
        cursor.close()
        conn.close()


# Baggage fee for a weight, worked out by the CalculateBaggageFee() SQL function
@app.route('/api/baggage-fee', methods=['POST'])
def baggage_fee():
    data = request.get_json(silent=True) or {}
    try:
        weight = Decimal(str(data.get('weight_kg')))
    except (InvalidOperation, ValueError):
        return jsonify({'error': 'weight_kg must be a number.'}), 400
    if not weight.is_finite() or weight < 0 or weight > 100:
        return jsonify({'error': 'weight_kg must be between 0 and 100.'}), 400

    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute('SELECT CalculateBaggageFee(%s)', (weight,))
        fee = cursor.fetchone()[0]
        return jsonify({
            'status': 'Success',
            'weight_kg': float(weight),
            'excess_kg': float(max(weight - 20, 0)),
            'fee': float(fee),
        }), 200
    except Error:
        return db_error('baggage-fee')
    finally:
        cursor.close()
        conn.close()


# Refund rules, shown to passengers before they cancel
@app.route('/api/refund-policy', methods=['GET'])
def refund_policy():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT min_hours_before, refund_percent, label FROM Refund_Policy ORDER BY min_hours_before DESC")
        rows = cursor.fetchall()
        for r in rows:
            r['refund_percent'] = float(r['refund_percent'])
        return jsonify(rows), 200
    except Error:
        return db_error('refund-policy')
    finally:
        cursor.close()
        conn.close()


# ---------------------------------------------------------------------------
# Passenger routes (login needed)
# ---------------------------------------------------------------------------

# Book one or more seats on a flight.
# Everything runs in one transaction: if any step fails, nothing is saved.
@app.route('/api/create-booking', methods=['POST'])
@jwt_required()
def create_booking():
    passenger_id = get_jwt_identity()

    data = request.get_json(silent=True)
    if not data:
        return jsonify({'error': 'request body must be a valid JSON'}), 400

    flight_id = data.get('flight_id')
    seat_numbers = data.get('seat_numbers')

    if (not isinstance(flight_id, int) or isinstance(flight_id, bool) or flight_id < 1
            or not isinstance(seat_numbers, list) or not seat_numbers):
        return jsonify({'error': "Missing required fields: 'flight_id' and 'seat_numbers' are mandatory. seat_numbers is an array"}), 400

    seat_numbers = [str(s).strip().upper() for s in seat_numbers]
    quantity = len(seat_numbers)
    use_wallet = data.get('use_wallet') is True

    if quantity > MAX_SEATS_PER_BOOKING:
        return jsonify({'error': f'A maximum of {MAX_SEATS_PER_BOOKING} seats can be booked at once.'}), 400
    if len(set(seat_numbers)) != quantity:
        return jsonify({'error': 'The same seat was selected more than once.'}), 400

    # Checked baggage weight for each seat. Only the weight comes from the
    # browser; all prices are worked out from the database below.
    baggage_kg = {seat: FREE_BAGGAGE_KG for seat in seat_numbers}
    for item in data.get('seat_baggage') or []:
        if not isinstance(item, dict):
            return jsonify({'error': 'seat_baggage must be a list of {seat, weight}.'}), 400
        seat = str(item.get('seat', '')).strip().upper()
        try:
            weight = Decimal(str(item.get('weight')))
        except (InvalidOperation, ValueError):
            return jsonify({'error': f'Baggage weight for seat {seat} must be a number.'}), 400
        if seat not in baggage_kg:
            return jsonify({'error': f'Baggage was given for seat {seat}, which is not in this booking.'}), 400
        if not weight.is_finite() or weight < 0 or weight > MAX_BAGGAGE_KG:
            return jsonify({'error': f'Baggage for seat {seat} must be between 0 and {MAX_BAGGAGE_KG} kg.'}), 400
        baggage_kg[seat] = weight.quantize(Decimal('0.01'))

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        # Start the transaction before the first query
        conn.start_transaction()

        # Lock the passenger's row so two bookings can't spend the same wallet money.
        # Accounts made with Google must add a passport and mobile number first.
        cursor.execute("SELECT passport, mobile, wallet_balance FROM User WHERE id = %s FOR UPDATE", (passenger_id,))
        profile = cursor.fetchone()
        if not profile or not profile['passport'] or not profile['mobile']:
            conn.rollback()
            return jsonify({'error': 'Please add your passport and mobile number before booking.', 'code': 'profile_incomplete'}), 409

        # Lock the flight's row (FOR UPDATE). Other bookings for this flight
        # wait here until this transaction ends, so seats can't be double booked.
        cursor.execute("""
            SELECT
                f.id,
                f.base_fare,
                f.booked_seats,
                ac.capacity,
                (ac.capacity - f.booked_seats) AS remaining_seats,
                (f.departure_time <= NOW()) AS departed
            FROM Flight f JOIN Aircraft ac ON f.aircraft_id = ac.id
            WHERE f.id = %s
            FOR UPDATE""", (flight_id,))
        flight = cursor.fetchone()

        if not flight:
            conn.rollback()
            return jsonify({"error": f"Flight with ID {flight_id} does not exists"}), 404

        if flight['departed']:
            conn.rollback()
            return jsonify({'error': 'This flight has already departed and can no longer be booked.'}), 409

        invalid = [s for s in seat_numbers if not valid_seat(s, flight['capacity'])]
        if invalid:
            conn.rollback()
            return jsonify({'error': f"Seats {invalid} do not exist on this aircraft."}), 400

        if flight['remaining_seats'] < quantity:
            conn.rollback()
            return jsonify({'error': f'Booking rejected: Only {flight["remaining_seats"]} seats left.', 'remaining_seats': flight['remaining_seats']}), 409

        # Are any of the chosen seats already taken?
        placeholders = ','.join(['%s'] * quantity)
        cursor.execute(
            f"""SELECT seat_no FROM Booking
                WHERE flight_id = %s AND status = 'CONFIRMED' AND seat_no IN ({placeholders}) FOR UPDATE""",
            [flight_id] + seat_numbers,
        )
        taken_list = [s['seat_no'] for s in cursor.fetchall()]
        if taken_list:
            conn.rollback()
            return jsonify({'error': f"Seats {taken_list} are already occupied on this flight.", 'taken_seats': taken_list}), 409

        # Price of each seat: the cabin comes from SeatCabinCode() and Cabin_Class,
        # the baggage fee from CalculateBaggageFee(). The fare is read from the
        # locked flight row, so it can't change during the booking.
        price_query = """
            SELECT c.code AS cabin_code, c.name AS cabin_name, c.surcharge,
                   CalculateBaggageFee(%s) AS baggage_fee
            FROM Cabin_Class c
            WHERE c.code = SeatCabinCode(%s)"""

        # The trg_AfterBookingInsert trigger adds 1 to Flight.booked_seats for each row
        insert_query = """
            INSERT INTO Booking
                (flight_id, passenger_id, seat_no, status,
                 cabin_code, fare, cabin_surcharge, service_fee, baggage_kg, baggage_fee)
            VALUES (%s, %s, %s, 'CONFIRMED', %s, %s, %s, %s, %s, %s)"""

        booking_ids = []
        charges = []
        seat_totals = []
        for seat in seat_numbers:
            cursor.execute(price_query, (baggage_kg[seat], seat))
            price = cursor.fetchone()
            if not price:
                conn.rollback()
                return jsonify({'error': f'Seat {seat} is not in any cabin class.'}), 400

            cursor.execute(insert_query, (
                flight_id, passenger_id, seat,
                price['cabin_code'], flight['base_fare'], price['surcharge'],
                SERVICE_FEE_PER_SEAT, baggage_kg[seat], price['baggage_fee'],
            ))
            booking_id = cursor.lastrowid
            booking_ids.append(booking_id)
            total = flight['base_fare'] + price['surcharge'] + SERVICE_FEE_PER_SEAT + price['baggage_fee']
            seat_totals.append((booking_id, seat, total))
            charges.append({
                'booking_id': booking_id,
                'seat_no': seat,
                'cabin_code': price['cabin_code'],
                'cabin_name': price['cabin_name'],
                'fare': float(flight['base_fare']),
                'cabin_surcharge': float(price['surcharge']),
                'service_fee': float(SERVICE_FEE_PER_SEAT),
                'baggage_kg': float(baggage_kg[seat]),
                'baggage_fee': float(price['baggage_fee']),
                'total_price': float(total),
            })

        # Pay from the wallet first, with one wallet row per seat, so a later
        # cancellation shows how that seat was paid. The wallet trigger lowers
        # User.wallet_balance, and its CHECK rule stops the balance going negative.
        # Whatever the wallet doesn't cover is paid by card.
        grand_total = sum(t for _, _, t in seat_totals)
        wallet_used = Decimal('0.00')
        if use_wallet and profile['wallet_balance'] > 0:
            remaining = min(profile['wallet_balance'], grand_total)
            for booking_id, seat, seat_total in seat_totals:
                take = min(remaining, seat_total)
                if take <= 0:
                    break
                cursor.execute(
                    """INSERT INTO Wallet_Transaction (passenger_id, booking_id, type, amount, description)
                       VALUES (%s, %s, 'PAYMENT', %s, %s)""",
                    (passenger_id, booking_id, -take, f'Payment for seat {seat} on ST-{flight_id}'),
                )
                remaining -= take
                wallet_used += take

        # Save everything together
        conn.commit()

        return jsonify({
            'status': 'Success',
            'message': f'{quantity} seats booked successfully!',
            'data': {
                "flight_id": flight_id,
                "passenger_id": passenger_id,
                "seat_numbers": seat_numbers,
                "booking_ids": booking_ids,
                "seats": charges,
                "total_paid": round(sum(c['total_price'] for c in charges), 2),
                "wallet_used": float(wallet_used),
                "card_charged": float(grand_total - wallet_used),
                "wallet_balance": float(profile['wallet_balance'] - wallet_used),
                "status": "CONFIRMED"
            }
        }), 201

    except IntegrityError as err:
        # The unique index uq_booking_active_seat stopped a second booking of the same seat
        conn.rollback()
        if err.errno == ER_DUPLICATE_ENTRY:
            return jsonify({'error': 'One of the selected seats was just booked by another traveler.', 'taken_seats': []}), 409
        return db_error('create-booking')

    except Error:
        conn.rollback()
        return db_error('create-booking')

    finally:
        cursor.close()
        conn.close()


# Boarding pass: the passenger's confirmed seats on one flight
@app.route('/api/view-ticket/<int:flight_id>', methods=['GET'])
@jwt_required()
def view_ticket(flight_id):
    current_passenger_id = get_jwt_identity()

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT
                b.id AS booking_reference,
                b.seat_no,
                b.status,
                b.booking_date,
                b.cabin_code,
                c.name AS cabin_name,
                c.boarding_group,
                b.fare,
                b.cabin_surcharge,
                b.service_fee,
                b.baggage_kg,
                b.baggage_fee,
                b.total_price,
                p.first_name,
                p.last_name,
                p.passport,
                p.email,
                f.id as flight_id,
                f.origin_code,
                orig.name AS origin_airport,
                orig.city AS origin_city,
                f.destination_code,
                dest.name AS destination_airport,
                dest.city AS destination_city,
                f.departure_time,
                f.arrival_time,
                f.base_fare,
                ac.model AS aircraft_model
            FROM Booking b
            JOIN User p ON b.passenger_id = p.id
            JOIN Flight f ON b.flight_id = f.id
            JOIN Aircraft ac ON f.aircraft_id = ac.id
            JOIN Airport orig ON f.origin_code = orig.code
            JOIN Airport dest ON f.destination_code = dest.code
            LEFT JOIN Cabin_Class c ON c.code = b.cabin_code
            WHERE b.flight_id = %s AND b.passenger_id = %s AND b.status = 'CONFIRMED'
            ORDER BY b.id;
        """, (flight_id, current_passenger_id))
        tickets = cursor.fetchall()

        if not tickets:
            return jsonify({'error': 'Booking not found or unauthorized access.'}), 404

        seat_fields = ('booking_reference', 'seat_no', 'booking_date', 'cabin_code', 'cabin_name',
                       'boarding_group', 'fare', 'cabin_surcharge', 'service_fee',
                       'baggage_kg', 'baggage_fee', 'total_price')
        money_fields = ('fare', 'cabin_surcharge', 'service_fee', 'baggage_kg', 'baggage_fee', 'total_price')

        # Flight and passenger details once, then one entry per seat with its price
        boarding_pass = {k: v for k, v in tickets[0].items() if k not in seat_fields}
        boarding_pass['base_fare'] = float(boarding_pass['base_fare'])
        boarding_pass['booking_date'] = min(t['booking_date'] for t in tickets)
        boarding_pass['seats'] = [
            {k: (float(t[k]) if k in money_fields and t[k] is not None else t[k]) for k in seat_fields if k != 'booking_date'}
            for t in tickets
        ]
        boarding_pass['total_paid'] = round(sum(s['total_price'] for s in boarding_pass['seats']), 2)

        # How much of these seats was paid from the wallet (the rest was paid by card)
        ids = [s['booking_reference'] for s in boarding_pass['seats']]
        cursor.execute(
            f"""SELECT COALESCE(-SUM(amount), 0) AS paid FROM Wallet_Transaction
                WHERE type = 'PAYMENT' AND booking_id IN ({','.join(['%s'] * len(ids))})""",
            ids,
        )
        boarding_pass['wallet_paid'] = float(cursor.fetchone()['paid'])

        return jsonify({"status": "Success", "data": boarding_pass}), 200

    except Error:
        return db_error('view-ticket')

    finally:
        cursor.close()
        conn.close()


# The passenger's trips: one row per flight and status, so confirmed and
# cancelled seats are listed separately
@app.route('/api/my-bookings', methods=['GET'])
@jwt_required()
def get_my_bookings():
    current_passenger_id = get_jwt_identity()

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT
                b.flight_id,
                b.status,
                f.origin_code,
                orig.name AS origin_airport,
                orig.city AS origin_city,
                f.destination_code,
                dest.name AS destination_airport,
                dest.city AS destination_city,
                f.departure_time,
                f.arrival_time,
                f.base_fare,
                (f.departure_time <= NOW()) AS departed,
                GROUP_CONCAT(b.id ORDER BY b.seat_no ASC) AS booking_ids,
                GROUP_CONCAT(b.seat_no ORDER BY b.seat_no ASC SEPARATOR ', ') AS seats,
                COUNT(b.id) AS seat_count,
                SUM(b.total_price) AS total_paid,
                GROUP_CONCAT(b.total_price ORDER BY b.seat_no ASC) AS seat_prices,
                COALESCE(SUM(w.amount), 0) AS refunded,
                RefundPercent(f.departure_time) AS refund_percent,
                MAX(b.booking_date) AS latest_booking_date
            FROM Booking b
            JOIN Flight f ON b.flight_id = f.id
            JOIN Airport orig ON f.origin_code = orig.code
            JOIN Airport dest ON f.destination_code = dest.code
            LEFT JOIN Wallet_Transaction w ON w.booking_id = b.id AND w.type = 'REFUND'
            WHERE b.passenger_id = %s
            GROUP BY
                b.flight_id,
                b.status,
                f.origin_code,
                orig.name,
                orig.city,
                f.destination_code,
                dest.name,
                dest.city,
                f.departure_time,
                f.arrival_time,
                f.base_fare
            ORDER BY f.departure_time DESC, b.status DESC;
        """, (current_passenger_id,))
        bookings = cursor.fetchall()

        # Turn the comma-separated GROUP_CONCAT values into lists
        for item in bookings:
            item['booking_ids'] = [int(bid) for bid in item['booking_ids'].split(',')] if item.get('booking_ids') else []
            item['seats'] = [s.strip() for s in item['seats'].split(',')] if item.get('seats') else []
            item['departed'] = bool(item['departed'])
            item['total_fare'] = float(item.pop('total_paid') or 0)
            item['seat_prices'] = [float(p) for p in item['seat_prices'].split(',')] if item.get('seat_prices') else []
            item['refunded'] = float(item['refunded'])
            item['refund_percent'] = float(item['refund_percent'] or 0)

        return jsonify({
            "status": "Success",
            "count": len(bookings),
            "data": bookings
        }), 200

    except Error:
        return db_error('my-bookings')

    finally:
        cursor.close()
        conn.close()


# Cancel some of the passenger's own seats. The refund goes to their wallet.
@app.route('/api/cancel-booking', methods=['POST'])
@jwt_required()
def cancel_booking():
    current_passenger_id = int(get_jwt_identity())
    booking_ids = (request.get_json(silent=True) or {}).get('booking_ids')

    if not is_id_list(booking_ids):
        return jsonify({'status': 'Error', 'message': 'booking_ids must be a non-empty array of booking IDs.'}), 400

    booking_ids = list(set(booking_ids))
    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        conn.start_transaction()

        # Every booking must belong to the signed-in passenger
        placeholders = ','.join(['%s'] * len(booking_ids))
        cursor.execute(
            f"""SELECT b.id, (f.departure_time <= NOW()) AS departed
                FROM Booking b JOIN Flight f ON b.flight_id = f.id
                WHERE b.id IN ({placeholders}) AND b.passenger_id = %s FOR UPDATE""",
            booking_ids + [current_passenger_id],
        )
        rows = cursor.fetchall()
        if {row[0] for row in rows} != set(booking_ids):
            conn.rollback()
            return jsonify({'status': 'Error', 'message': 'One or more bookings were not found on your account.'}), 403

        if any(row[1] for row in rows):
            conn.rollback()
            return jsonify({'status': 'Error', 'message': 'Bookings on flights that have already departed cannot be cancelled.'}), 409

        # CancelBookingWithRefund frees the seat and adds the refund (from
        # Refund_Policy) to the wallet. Triggers write the audit row and
        # update the balance. All of it is saved together or not at all.
        refunded = Decimal('0.00')
        for b_id in booking_ids:
            result = cursor.callproc('CancelBookingWithRefund', [b_id, False, 0])
            refunded += Decimal(str(result[2] or 0))

        cursor.execute("SELECT wallet_balance FROM User WHERE id = %s", (current_passenger_id,))
        balance = cursor.fetchone()[0]
        conn.commit()

        return jsonify({
            'status': 'Success',
            'message': f'{len(booking_ids)} bookings have been cancelled successfully!',
            'refunded': float(refunded),
            'wallet_balance': float(balance),
        }), 200

    except Error:
        conn.rollback()
        return db_error('cancel-booking')

    finally:
        cursor.close()
        conn.close()


# Wallet balance and history (refunds in, payments out)
@app.route('/api/wallet', methods=['GET'])
@jwt_required()
def get_wallet():
    passenger_id = get_jwt_identity()
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT wallet_balance FROM User WHERE id = %s", (passenger_id,))
        row = cursor.fetchone()
        cursor.execute(
            """SELECT w.id, w.type, w.amount, w.description, w.created_at, w.booking_id,
                      b.flight_id, b.seat_no, f.origin_code, f.destination_code
               FROM Wallet_Transaction w
               LEFT JOIN Booking b ON b.id = w.booking_id
               LEFT JOIN Flight f ON f.id = b.flight_id
               WHERE w.passenger_id = %s
               ORDER BY w.created_at DESC, w.id DESC
               LIMIT 200""",
            (passenger_id,),
        )
        transactions = cursor.fetchall()
        for t in transactions:
            t['amount'] = float(t['amount'])
        return jsonify({
            'balance': float(row['wallet_balance']) if row else 0.0,
            'transactions': transactions,
        }), 200
    except Error:
        return db_error('wallet')
    finally:
        cursor.close()
        conn.close()


# ---------------------------------------------------------------------------
# Admin routes (only for users whose role is ADMIN)
# ---------------------------------------------------------------------------
def parse_flight_form(data):
    """Check the admin flight form. Returns (values, None) or (None, error message)."""
    try:
        aircraft_id = int(data.get("aircraft_id"))
    except (TypeError, ValueError):
        return None, "Choose an aircraft."

    origin = str(data.get("origin_code") or "").strip().upper()
    destination = str(data.get("destination_code") or "").strip().upper()
    if len(origin) != 3 or len(destination) != 3:
        return None, "Choose an origin and a destination airport."
    if origin == destination:
        return None, "Origin and destination must be different airports."

    try:
        departure = datetime.fromisoformat(str(data.get("departure_time")))
        arrival = datetime.fromisoformat(str(data.get("arrival_time")))
    except ValueError:
        return None, "Enter valid departure and arrival times."
    if arrival <= departure:
        return None, "Arrival time must be after the departure time."

    try:
        fare = Decimal(str(data.get("base_fare")))
    except (InvalidOperation, ValueError):
        return None, "Enter a valid base fare."
    if not fare.is_finite() or fare <= 0 or fare >= Decimal("100000000"):
        return None, "Base fare must be greater than 0."

    return {
        "aircraft_id": aircraft_id,
        "origin_code": origin,
        "destination_code": destination,
        "departure_time": departure.replace(tzinfo=None),
        "arrival_time": arrival.replace(tzinfo=None),
        "base_fare": fare.quantize(Decimal("0.01")),
    }, None


def flight_rule_message(err):
    """A readable message for a flight that breaks a database rule."""
    if err.errno == ER_NO_REFERENCED_ROW:
        return "The selected airport or aircraft does not exist."
    if err.errno == ER_CHECK_CONSTRAINT_VIOLATED:
        return "The flight breaks a schedule rule (times, airports or fare)."
    return "The flight could not be saved."


# Airports and aircraft for the dropdowns in the flight form
@app.route("/api/admin/meta", methods=["GET"])
@admin_required
def admin_meta():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT code, name, city FROM Airport ORDER BY city")
        airports = cursor.fetchall()
        cursor.execute("SELECT id, model, capacity FROM Aircraft ORDER BY model")
        aircraft = cursor.fetchall()
        return jsonify({"airports": airports, "aircraft": aircraft}), 200
    except Error:
        return db_error("admin-meta")
    finally:
        cursor.close()
        conn.close()


# All flights, past and upcoming
@app.route("/api/admin/flights", methods=["GET"])
@admin_required
def admin_list_flights():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            """SELECT v.*, f.aircraft_id, (v.departure_time <= NOW()) AS departed
               FROM vw_FlightAvailability v JOIN Flight f ON f.id = v.flight_id
               ORDER BY v.departure_time DESC"""
        )
        flights = cursor.fetchall()
        for f in flights:
            f["departed"] = bool(f["departed"])
        return jsonify(flights), 200
    except Error:
        return db_error("admin-list-flights")
    finally:
        cursor.close()
        conn.close()


# Add a flight
@app.route("/api/admin/flights", methods=["POST"])
@admin_required
def admin_create_flight():
    values, error = parse_flight_form(request.get_json(silent=True) or {})
    if error:
        return jsonify({"error": error}), 400

    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        conn.start_transaction()
        cursor.execute(
            """INSERT INTO Flight (aircraft_id, origin_code, destination_code, departure_time, arrival_time, base_fare)
               VALUES (%s, %s, %s, %s, %s, %s)""",
            (values["aircraft_id"], values["origin_code"], values["destination_code"],
             values["departure_time"], values["arrival_time"], values["base_fare"]),
        )
        flight_id = cursor.lastrowid
        conn.commit()
        return jsonify({"status": "Success", "message": f"Flight {flight_id} created.", "flight_id": flight_id}), 201
    except IntegrityError as err:
        conn.rollback()
        return jsonify({"error": flight_rule_message(err)}), 400
    except Error as err:
        conn.rollback()
        if err.errno == ER_CHECK_CONSTRAINT_VIOLATED:
            return jsonify({"error": flight_rule_message(err)}), 400
        return db_error("admin-create-flight")
    finally:
        cursor.close()
        conn.close()


# Change a flight (route, times, fare or aircraft)
@app.route("/api/admin/flights/<int:flight_id>", methods=["PUT"])
@admin_required
def admin_update_flight(flight_id):
    values, error = parse_flight_form(request.get_json(silent=True) or {})
    if error:
        return jsonify({"error": error}), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        conn.start_transaction()

        # Lock the flight so no one can book it while the aircraft is being changed
        cursor.execute("SELECT id, booked_seats FROM Flight WHERE id = %s FOR UPDATE", (flight_id,))
        flight = cursor.fetchone()
        if not flight:
            conn.rollback()
            return jsonify({"error": f"Flight {flight_id} was not found."}), 404

        cursor.execute("SELECT capacity FROM Aircraft WHERE id = %s", (values["aircraft_id"],))
        aircraft = cursor.fetchone()
        if not aircraft:
            conn.rollback()
            return jsonify({"error": "The selected aircraft does not exist."}), 400

        # A smaller aircraft must still have every seat that is already booked
        cursor.execute(
            "SELECT seat_no FROM Booking WHERE flight_id = %s AND status = 'CONFIRMED'", (flight_id,)
        )
        missing_seats = [r["seat_no"] for r in cursor.fetchall() if not valid_seat(r["seat_no"], aircraft["capacity"])]
        if flight["booked_seats"] > aircraft["capacity"] or missing_seats:
            conn.rollback()
            return jsonify({
                "error": "That aircraft is too small for the seats already booked on this flight."
            }), 409

        cursor.execute(
            """UPDATE Flight
               SET aircraft_id = %s, origin_code = %s, destination_code = %s,
                   departure_time = %s, arrival_time = %s, base_fare = %s
               WHERE id = %s""",
            (values["aircraft_id"], values["origin_code"], values["destination_code"],
             values["departure_time"], values["arrival_time"], values["base_fare"], flight_id),
        )
        conn.commit()
        return jsonify({"status": "Success", "message": f"Flight {flight_id} updated."}), 200
    except IntegrityError as err:
        conn.rollback()
        return jsonify({"error": flight_rule_message(err)}), 400
    except Error as err:
        conn.rollback()
        if err.errno == ER_CHECK_CONSTRAINT_VIOLATED:
            return jsonify({"error": flight_rule_message(err)}), 400
        return db_error("admin-update-flight")
    finally:
        cursor.close()
        conn.close()


# Delete a flight. Only possible while it has no bookings.
@app.route("/api/admin/flights/<int:flight_id>", methods=["DELETE"])
@admin_required
def admin_delete_flight(flight_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        conn.start_transaction()
        cursor.execute("DELETE FROM Flight WHERE id = %s", (flight_id,))
        if cursor.rowcount == 0:
            conn.rollback()
            return jsonify({"error": f"Flight {flight_id} was not found."}), 404
        conn.commit()
        return jsonify({"status": "Success", "message": f"Flight {flight_id} deleted."}), 200
    except IntegrityError as err:
        conn.rollback()
        if err.errno == ER_ROW_IS_REFERENCED:
            # Booking.flight_id is ON DELETE RESTRICT, so booking history is never lost
            return jsonify({
                "error": "This flight has bookings (active or cancelled), so it cannot be deleted. "
                         "Reschedule it instead."
            }), 409
        return db_error("admin-delete-flight")
    except Error:
        conn.rollback()
        return db_error("admin-delete-flight")
    finally:
        cursor.close()
        conn.close()


# Every passenger's bookings (newest first)
@app.route("/api/admin/bookings", methods=["GET"])
@admin_required
def admin_list_bookings():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            """SELECT b.id AS booking_id, b.seat_no, b.status, b.booking_date,
                      p.id AS passenger_id, p.first_name, p.last_name, p.email,
                      f.id AS flight_id, f.origin_code, f.destination_code,
                      f.departure_time, f.base_fare,
                      b.cabin_code, b.baggage_kg, b.total_price,
                      (f.departure_time <= NOW()) AS departed
               FROM Booking b
               JOIN User p ON b.passenger_id = p.id
               JOIN Flight f ON b.flight_id = f.id
               ORDER BY b.booking_date DESC, b.id DESC
               LIMIT 1000"""
        )
        bookings = cursor.fetchall()
        for b in bookings:
            b["departed"] = bool(b["departed"])
        return jsonify(bookings), 200
    except Error:
        return db_error("admin-list-bookings")
    finally:
        cursor.close()
        conn.close()


# Cancel any passenger's booking. Cancelled by the airline, so always a 100% refund.
@app.route("/api/admin/cancel-booking", methods=["POST"])
@admin_required
def admin_cancel_booking():
    booking_ids = (request.get_json(silent=True) or {}).get("booking_ids")
    if not is_id_list(booking_ids):
        return jsonify({"error": "booking_ids must be a non-empty array of booking IDs."}), 400

    booking_ids = list(set(booking_ids))
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        conn.start_transaction()
        placeholders = ",".join(["%s"] * len(booking_ids))
        cursor.execute(f"SELECT id FROM Booking WHERE id IN ({placeholders}) FOR UPDATE", booking_ids)
        if len(cursor.fetchall()) != len(booking_ids):
            conn.rollback()
            return jsonify({"error": "One or more bookings were not found."}), 404

        refunded = Decimal("0.00")
        for b_id in booking_ids:
            result = cursor.callproc("CancelBookingWithRefund", [b_id, True, 0])
            refunded += Decimal(str(result[2] or 0))
        conn.commit()
        return jsonify({
            "status": "Success",
            "message": f"{len(booking_ids)} booking(s) cancelled. ${refunded:,.2f} refunded to wallets.",
            "refunded": float(refunded),
        }), 200
    except Error:
        conn.rollback()
        return db_error("admin-cancel-booking")
    finally:
        cursor.close()
        conn.close()


# Routes ranked by seats sold (vw_RouteRanking view)
@app.route("/api/admin/route-ranking", methods=["GET"])
@admin_required
def admin_route_ranking():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT * FROM vw_RouteRanking ORDER BY route_rank, origin_code, destination_code")
        return jsonify(cursor.fetchall()), 200
    except Error:
        return db_error("admin-route-ranking")
    finally:
        cursor.close()
        conn.close()


# Booking status changes recorded by the trg_AfterBookingUpdate trigger
@app.route("/api/admin/audit-log", methods=["GET"])
@admin_required
def admin_audit_log():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            """SELECT l.id, l.booking_id, l.old_status, l.new_status, l.changed_at,
                      b.seat_no, b.flight_id, f.origin_code, f.destination_code,
                      p.first_name, p.last_name, p.email
               FROM Booking_Audit_Log l
               JOIN Booking b ON l.booking_id = b.id
               JOIN Flight f ON b.flight_id = f.id
               JOIN User p ON b.passenger_id = p.id
               ORDER BY l.changed_at DESC, l.id DESC
               LIMIT 500"""
        )
        return jsonify(cursor.fetchall()), 200
    except Error:
        return db_error("admin-audit-log")
    finally:
        cursor.close()
        conn.close()


# ---------------------------------------------------------------------------
# Error handlers
# ---------------------------------------------------------------------------
@app.errorhandler(404)
def not_found_error(error):
    return jsonify({'error': 'Endpoint not found!'}), 404


@app.errorhandler(500)
def internal_error(error):
    return jsonify({'error': 'Internal Server Error!'}), 500


if __name__ == '__main__':
    port = int(os.environ.get('FLASK_RUN_PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=True)
