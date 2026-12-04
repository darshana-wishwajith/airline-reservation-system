"""
Administrator back-office API (Sprint 4 / FR-4.1, FR-4.2).

- Flight schedule CRUD (create, read, update, delete)
- Master list of every passenger reservation, with admin cancellation
- Route popularity ranking (vw_RouteRanking, RANK() window function)
- Booking audit log (written by the trg_AfterBookingUpdate trigger)

Every route requires a signed-in Passenger with role = 'ADMIN'.
All SQL is parameterized; writes run inside explicit transactions.
"""
import logging
from datetime import datetime
from decimal import Decimal, InvalidOperation

from flask import Blueprint, jsonify, request
from mysql.connector import Error, IntegrityError

from auth import admin_required
from db import get_db_connection
from seats import valid_seat

log = logging.getLogger(__name__)

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")

# MySQL error numbers raised by the schema's own integrity rules
ER_ROW_IS_REFERENCED = 1451       # FK ON DELETE RESTRICT (flight has bookings)
ER_NO_REFERENCED_ROW = 1452       # FK to a missing airport / aircraft
ER_CHECK_CONSTRAINT_VIOLATED = 3819  # chk_flight_times, chk_diff_airports, base_fare > 0


def _server_error(context):
    log.exception("Admin database error in %s", context)
    return jsonify({"error": "A server error occurred. Please try again."}), 500


def _parse_flight(data):
    """Validate a flight form. Returns (values, error)."""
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


def _integrity_message(err):
    if err.errno == ER_NO_REFERENCED_ROW:
        return "The selected airport or aircraft does not exist."
    if err.errno == ER_CHECK_CONSTRAINT_VIOLATED:
        return "The flight breaks a schedule rule (times, airports or fare)."
    return "The flight could not be saved."


# ---------------------------------------------------------------------------
# Reference data for the flight form
# ---------------------------------------------------------------------------
@admin_bp.route("/meta", methods=["GET"])
@admin_required
def meta():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT code, name, city FROM Airport ORDER BY city")
        airports = cursor.fetchall()
        cursor.execute("SELECT id, model, capacity FROM Aircraft ORDER BY model")
        aircraft = cursor.fetchall()
        return jsonify({"airports": airports, "aircraft": aircraft}), 200
    except Error:
        return _server_error("meta")
    finally:
        cursor.close()
        conn.close()


# ---------------------------------------------------------------------------
# Flight CRUD
# ---------------------------------------------------------------------------
@admin_bp.route("/flights", methods=["GET"])
@admin_required
def list_flights():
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
        return _server_error("list-flights")
    finally:
        cursor.close()
        conn.close()


@admin_bp.route("/flights", methods=["POST"])
@admin_required
def create_flight():
    values, error = _parse_flight(request.get_json(silent=True) or {})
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
        return jsonify({"error": _integrity_message(err)}), 400
    except Error as err:
        conn.rollback()
        if err.errno == ER_CHECK_CONSTRAINT_VIOLATED:
            return jsonify({"error": _integrity_message(err)}), 400
        return _server_error("create-flight")
    finally:
        cursor.close()
        conn.close()


@admin_bp.route("/flights/<int:flight_id>", methods=["PUT"])
@admin_required
def update_flight(flight_id):
    values, error = _parse_flight(request.get_json(silent=True) or {})
    if error:
        return jsonify({"error": error}), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        conn.start_transaction()

        # Lock the flight so no booking slips in while the aircraft changes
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

        # A smaller aircraft must still hold every confirmed seat
        cursor.execute(
            "SELECT seat_no FROM Booking WHERE flight_id = %s AND status = 'CONFIRMED'", (flight_id,)
        )
        stranded = [r["seat_no"] for r in cursor.fetchall() if not valid_seat(r["seat_no"], aircraft["capacity"])]
        if flight["booked_seats"] > aircraft["capacity"] or stranded:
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
        return jsonify({"error": _integrity_message(err)}), 400
    except Error as err:
        conn.rollback()
        if err.errno == ER_CHECK_CONSTRAINT_VIOLATED:
            return jsonify({"error": _integrity_message(err)}), 400
        return _server_error("update-flight")
    finally:
        cursor.close()
        conn.close()


@admin_bp.route("/flights/<int:flight_id>", methods=["DELETE"])
@admin_required
def delete_flight(flight_id):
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
            # Booking.flight_id is ON DELETE RESTRICT: booking history is never lost
            return jsonify({
                "error": "This flight has bookings (active or cancelled), so it cannot be deleted. "
                         "Reschedule it instead."
            }), 409
        return _server_error("delete-flight")
    except Error:
        conn.rollback()
        return _server_error("delete-flight")
    finally:
        cursor.close()
        conn.close()


# ---------------------------------------------------------------------------
# All passenger reservations (FR-4.2)
# ---------------------------------------------------------------------------
@admin_bp.route("/bookings", methods=["GET"])
@admin_required
def list_bookings():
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
               JOIN Passenger p ON b.passenger_id = p.id
               JOIN Flight f ON b.flight_id = f.id
               ORDER BY b.booking_date DESC, b.id DESC
               LIMIT 1000"""
        )
        bookings = cursor.fetchall()
        for b in bookings:
            b["departed"] = bool(b["departed"])
        return jsonify(bookings), 200
    except Error:
        return _server_error("list-bookings")
    finally:
        cursor.close()
        conn.close()


@admin_bp.route("/cancel-booking", methods=["POST"])
@admin_required
def admin_cancel_booking():
    booking_ids = (request.get_json(silent=True) or {}).get("booking_ids")
    if (not isinstance(booking_ids, list) or not booking_ids or len(booking_ids) > 50
            or not all(isinstance(b, int) and not isinstance(b, bool) for b in booking_ids)):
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

        # Cancelled by the airline: always a 100% refund to the passenger's
        # wallet. The audit and wallet triggers record each change.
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
        return _server_error("admin-cancel-booking")
    finally:
        cursor.close()
        conn.close()


# ---------------------------------------------------------------------------
# Analytics and audit
# ---------------------------------------------------------------------------
@admin_bp.route("/route-ranking", methods=["GET"])
@admin_required
def route_ranking():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT * FROM vw_RouteRanking ORDER BY route_rank, origin_code, destination_code")
        return jsonify(cursor.fetchall()), 200
    except Error:
        return _server_error("route-ranking")
    finally:
        cursor.close()
        conn.close()


@admin_bp.route("/audit-log", methods=["GET"])
@admin_required
def audit_log():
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
               JOIN Passenger p ON b.passenger_id = p.id
               ORDER BY l.changed_at DESC, l.id DESC
               LIMIT 500"""
        )
        return jsonify(cursor.fetchall()), 200
    except Error:
        return _server_error("audit-log")
    finally:
        cursor.close()
        conn.close()
