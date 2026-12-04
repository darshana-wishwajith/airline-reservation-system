import os
import logging
from decimal import Decimal, InvalidOperation
from flask import Flask, request, jsonify
from mysql.connector import Error, IntegrityError
from dotenv import load_dotenv
from flask_jwt_extended import jwt_required, get_jwt_identity
from flask_cors import CORS

# import db connection
from db import get_db_connection
# login, signup, Google sign-in, password reset, rate limiting, JWT config
from auth import init_auth
# admin back-office API (flight CRUD, all bookings, analytics, audit log)
from admin import admin_bp
# 3-3 cabin layout: which seat labels exist on an aircraft
from seats import valid_seat

load_dotenv()

logging.basicConfig(level=logging.INFO)
log = logging.getLogger(__name__)

app = Flask(__name__)

# The production frontend calls /api through a Vercel rewrite (same origin), so
# CORS is only needed when a browser calls this server directly (local dev).
# FRONTEND_ORIGINS is a comma-separated list, e.g. "http://localhost:5173".
# Trailing slashes are stripped: browsers send the Origin header without one.
FRONTEND_ORIGINS = [o.strip().rstrip("/") for o in os.environ.get("FRONTEND_ORIGINS", "http://localhost:5173").split(",") if o.strip().rstrip("/")]
CORS(app, supports_credentials=True, origins=FRONTEND_ORIGINS)

# JWT cookies + CSRF, rate limiter and the /api/auth/* routes (see auth.py)
init_auth(app)
app.register_blueprint(admin_bp)

MAX_SEATS_PER_BOOKING = 6
# Pricing that is not stored per cabin: a flat fee per seat and the baggage limits
# (the free 20 kg and $15/kg excess rate live in the CalculateBaggageFee() function)
SERVICE_FEE_PER_SEAT = Decimal("35.00")
FREE_BAGGAGE_KG = Decimal("20.00")
MAX_BAGGAGE_KG = 50


def db_error(context):
    """Log the real database error server-side; never send it to the browser."""
    log.exception("Database error in %s", context)
    return jsonify({"error": "A server error occurred. Please try again."}), 500

# App Routes

# Get upcoming flight schedules (Read API) - public security view
@app.route('/api/flights', methods=['GET'])
def get_flights():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute('SELECT * FROM vw_PublicFlightSchedule ORDER BY departure_time;')
        flights = cursor.fetchall()
        return jsonify(flights), 200

    except Error:
        return db_error('flights')

    finally:
        cursor.close()
        conn.close()

# One flight with its occupied seats, for the seat map (Read API)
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

        # Prices the checkout shows are the same ones create-booking charges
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

# Search upcoming flights by origin and/or destination airport code (Read API)
# e.g. /api/search?origin=CMB&destination=DXB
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
        flights = cursor.fetchall()
        return jsonify(flights), 200

    except Error:
        return db_error('search')

    finally:
        cursor.close()
        conn.close()

# Excess baggage fee, computed by the CalculateBaggageFee() SQL function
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

# Book a flight
@app.route('/api/create-booking', methods=['POST'])
@jwt_required()
def create_booking():
    #get passenger id from JWT session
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

    # Checked baggage per seat (kg). Only the weight is taken from the client;
    # every price is worked out below from the database.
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
        #initialize ACID transaction (before any query: the connector refuses
        #start_transaction() once a statement has implicitly opened one)
        conn.start_transaction()

        # Google sign-up accounts must add passport + mobile before booking
        # Row lock on the passenger: two bookings can't spend the same wallet money
        cursor.execute("SELECT passport, mobile, wallet_balance FROM Passenger WHERE id = %s FOR UPDATE", (passenger_id,))
        profile = cursor.fetchone()
        if not profile or not profile['passport'] or not profile['mobile']:
            conn.rollback()
            return jsonify({'error': 'Please add your passport and mobile number before booking.', 'code': 'profile_incomplete'}), 409

        #InnoDB engine block row level locking to prevent concurrent bookings
        lock_query = """
            SELECT
                f.id,
                f.base_fare,
                f.booked_seats,
                ac.capacity,
                (ac.capacity - f.booked_seats) AS remaining_seats,
                (f.departure_time <= NOW()) AS departed
            FROM Flight f JOIN Aircraft ac ON f.aircraft_id = ac.id
            WHERE f.id = %s
            FOR UPDATE"""

        cursor.execute(lock_query, (flight_id,))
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

        #Pre-Insert collision check
        format_strings = ','.join(['%s'] * quantity)
        seat_check_query = f"""
            SELECT seat_no FROM Booking
            WHERE flight_id = %s AND status = 'CONFIRMED' AND seat_no IN ({format_strings}) FOR UPDATE """

        cursor.execute(seat_check_query, [flight_id] + seat_numbers)
        taken_list = [s['seat_no'] for s in cursor.fetchall()]

        if taken_list:
            conn.rollback()
            return jsonify({'error': f"Seats {taken_list} are already occupied on this flight.", 'taken_seats': taken_list}), 409

        #Price each seat in SQL: cabin from SeatCabinCode() + Cabin_Class,
        #excess baggage from CalculateBaggageFee(). The fare is the flight's
        #fare at this moment (row locked above), so the price can't drift.
        price_query = """
            SELECT c.code AS cabin_code, c.name AS cabin_name, c.surcharge,
                   CalculateBaggageFee(%s) AS baggage_fee
            FROM Cabin_Class c
            WHERE c.code = SeatCabinCode(%s)"""

        #Secure Booking Insertion (the AFTER INSERT trigger updates Flight.booked_seats)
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

        #Pay from the wallet first (one ledger row per seat, so a later
        #cancellation of any seat still shows how it was paid). The ledger
        #trigger lowers Passenger.wallet_balance; its CHECK stops overspending.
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

        #Atomic Commit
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
        # uq_booking_active_seat: another booking confirmed the same seat
        conn.rollback()
        if err.errno == 1062:
            return jsonify({'error': 'One of the selected seats was just booked by another traveler.', 'taken_seats': []}), 409
        return db_error('create-booking')

    except Error:
        conn.rollback()
        return db_error('create-booking')

    finally:
        cursor.close()
        conn.close()

#Booked Ticket Checking
@app.route('/api/view-ticket/<int:flight_id>', methods=['GET'])
@jwt_required()
def view_ticket(flight_id):
    current_passenger_id = get_jwt_identity()

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        query = """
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
            JOIN Passenger p ON b.passenger_id = p.id
            JOIN Flight f ON b.flight_id = f.id
            JOIN Aircraft ac ON f.aircraft_id = ac.id
            JOIN Airport orig ON f.origin_code = orig.code
            JOIN Airport dest ON f.destination_code = dest.code
            LEFT JOIN Cabin_Class c ON c.code = b.cabin_code
            WHERE b.flight_id = %s AND b.passenger_id = %s AND b.status = 'CONFIRMED'
            ORDER BY b.id;
        """

        cursor.execute(query, (flight_id, current_passenger_id))

        tickets = cursor.fetchall()

        if not tickets:
            return jsonify({'error': 'Booking not found or unauthorized access.'}), 404

        seat_fields = ('booking_reference', 'seat_no', 'booking_date', 'cabin_code', 'cabin_name',
                       'boarding_group', 'fare', 'cabin_surcharge', 'service_fee',
                       'baggage_kg', 'baggage_fee', 'total_price')
        money_fields = ('fare', 'cabin_surcharge', 'service_fee', 'baggage_kg', 'baggage_fee', 'total_price')

        # Flight + passenger once at the root, then one entry per seat with what was charged
        boarding_pass = {k: v for k, v in tickets[0].items() if k not in seat_fields}
        boarding_pass['base_fare'] = float(boarding_pass['base_fare'])
        boarding_pass['booking_date'] = min(t['booking_date'] for t in tickets)
        boarding_pass['seats'] = [
            {k: (float(t[k]) if k in money_fields and t[k] is not None else t[k]) for k in seat_fields if k != 'booking_date'}
            for t in tickets
        ]
        boarding_pass['total_paid'] = round(sum(s['total_price'] for s in boarding_pass['seats']), 2)

        # How much of these seats was paid from the wallet (the rest went on the card)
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

#my bookings
@app.route('/api/my-bookings', methods=['GET'])
@jwt_required()
def get_my_bookings():
    # Securely retrieve the authenticated passenger's ID from JWT cookie
    current_passenger_id = get_jwt_identity()

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        # Multi-table JOIN linking Booking, Flight, and Airport entities.
        # One row per flight AND status, so confirmed and cancelled seats never mix.
        query = """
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
        """
        cursor.execute(query, (current_passenger_id,))
        bookings = cursor.fetchall()

        # Format aggregated fields into clean lists for the React client
        for item in bookings:
            item['booking_ids'] = [int(bid) for bid in item['booking_ids'].split(',')] if item.get('booking_ids') else []
            item['seats'] = [s.strip() for s in item['seats'].split(',')] if item.get('seats') else []
            item['departed'] = bool(item['departed'])

            # What was charged for these seats (fare + cabin + fee + baggage, stored per booking)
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

#cancel booking (only the signed-in passenger's own bookings)
@app.route('/api/cancel-booking', methods=['POST'])
@jwt_required()
def cancel_booking():
    current_passenger_id = int(get_jwt_identity())
    data = request.get_json(silent=True) or {}
    booking_ids = data.get('booking_ids')

    # input validation for missing data
    if (not isinstance(booking_ids, list) or len(booking_ids) == 0 or len(booking_ids) > 50
            or not all(isinstance(b, int) and not isinstance(b, bool) for b in booking_ids)):
        return jsonify({'status': 'Error', 'message': 'booking_ids must be a non-empty array of booking IDs.'}), 400

    booking_ids = list(set(booking_ids))
    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        conn.start_transaction()

        # Ownership check: every booking must belong to the signed-in passenger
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

        # CancelBookingWithRefund releases the seat (CancelBooking), credits the
        # refund from Refund_Policy to the wallet; the triggers write the audit
        # row and update the balance. All of it commits or rolls back together.
        refunded = Decimal('0.00')
        for b_id in booking_ids:
            result = cursor.callproc('CancelBookingWithRefund', [b_id, False, 0])
            refunded += Decimal(str(result[2] or 0))

        cursor.execute("SELECT wallet_balance FROM Passenger WHERE id = %s", (current_passenger_id,))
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
        cursor.execute("SELECT wallet_balance FROM Passenger WHERE id = %s", (passenger_id,))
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

# Refund policy (public): what a cancellation returns to the wallet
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


#Error Handling
# Handle 404 Not Found Errors
@app.errorhandler(404)
def not_found_error(error):
    return jsonify({'error': 'Endpoint not found!'}), 404

# Handle 500 Internal Server Errors
@app.errorhandler(500)
def internal_error(error):
    return jsonify({'error': 'Internal Server Error!'}), 500

if __name__ == '__main__':
    port = int(os.environ.get('FLASK_RUN_PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=True)
