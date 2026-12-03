import os
from flask import Flask, render_template, request, jsonify
import mysql.connector
from mysql.connector import Error
from dotenv import load_dotenv
from werkzeug.security import generate_password_hash, check_password_hash
from flask_jwt_extended import JWTManager, jwt_required, create_access_token, set_access_cookies, unset_jwt_cookies, get_jwt_identity
import smtplib
import secrets
from datetime import datetime, timedelta
from email.message import EmailMessage
from flask_cors import CORS


# import db connection
from db import get_db_connection

load_dotenv()

app = Flask(__name__)
app.secret_key = os.environ.get("FLASK_SECRET_KEY", "super-secret")
# Allow your React frontend to send requests and secure JWT cookies.
# FRONTEND_ORIGINS is a comma-separated list, e.g. "https://my-app.vercel.app,http://localhost:5173"
# Trailing slashes are stripped: browsers send the Origin header without one, so
# "https://my-app.vercel.app/" would otherwise never match and CORS would block every request.
FRONTEND_ORIGINS = [o.strip().rstrip("/") for o in os.environ.get("FRONTEND_ORIGINS", "http://localhost:5173").split(",") if o.strip().rstrip("/")]
CORS(app, supports_credentials=True, origins=FRONTEND_ORIGINS)
# Set JWT_CROSS_SITE=true in Azure when the frontend is on a different domain (e.g. Vercel).
# Browsers only send cross-site cookies when they are SameSite=None and Secure.
JWT_CROSS_SITE = os.environ.get("JWT_CROSS_SITE", "false").lower() == "true"

#JWT Config
app.config['JWT_SECRET_KEY'] = os.environ.get("FLASK_SECRET_KEY", "super-secret")
app.config['JWT_TOKEN_LOCATION'] = ['cookies']
app.config['JWT_COOKIE_SECURE'] = JWT_CROSS_SITE #HTTPS (required when SameSite=None)
app.config['JWT_COOKIE_SAMESITE'] = 'None' if JWT_CROSS_SITE else 'Lax'
app.config['JWT_COOKIE_CSRF_PROTECT'] = False
jwt = JWTManager(app)

# App Routes

#this route is not used in the current version of the application, Decuppled React Server used instead but it can be used to serve a frontend page if needed.

# @app.route('/')  
# def home():
#     return render_template('index.html')

#Passenger registration
@app.route('/api/register', methods=['POST'])
def register_passenger():
    data = request.json
    email = data.get('email')
    password = data.get('password')
    mobile = data.get('mobile')
    passport = data.get('passport')
    first_name = data.get('first_name')
    last_name = data.get('last_name')

    if not all([email, password, mobile, passport, first_name, last_name]):
        return jsonify({'error': 'All fields are required!'}), 400

    hashed_pw = generate_password_hash(password)

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        conn.start_transaction()

        # Parameterized query to prevent SQL injection
        query = """INSERT INTO Passenger (email, password_hash, mobile, passport, first_name, last_name) VALUES (%s, %s, %s, %s, %s, %s)"""

        cursor.execute(query, (email, hashed_pw, mobile, passport, first_name, last_name))

        conn.commit()
        return jsonify({'status': 'Success', 'message': 'Registration Successfull!'}), 201

    except mysql.connector.IntegrityError:
        #catch the UNIQUE constraint violations
        conn.rollback()
        return jsonify({'error': 'Email, mobile, or Passport already registered.'}), 409

    except mysql.connector.Error as e: 
        #catch any kind of mysql errors
        conn.rollback()
        return jsonify({'error': 'Database error', 'details': str(e)}), 500

    finally:
        cursor.close()
        conn.close()
    

#Passenger Login
@app.route('/api/login', methods=['POST'])
def login_passenger():

    data = request.json
    email = data.get('email')
    password = data.get('password')

    if not email or not password:
        return jsonify({'error': 'Email and Password Required!'})

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        query = """SELECT * FROM Passenger WHERE email = %s"""
        cursor.execute(query, (email,))
        passenger = cursor.fetchone()

        if passenger and check_password_hash(passenger['password_hash'], password):

            #create JWT token
            jwt_token = create_access_token(identity = str(passenger['id']))

            response = jsonify({
                'status': 'Success',
                'message': f"Welcome Back, {passenger['first_name']}"
            })

            #Attach JWT token to HttpOnly Cookie
            set_access_cookies(response, jwt_token)
            return response, 200
        
        else:
            return jsonify({'error': 'Invalid Credentails!'}), 401

    except mysql.connector.Error as e:
        return jsonify({'error': 'Database Error', 'details': str(e)}), 500

    finally:
        cursor.close()
        conn.close()

#Passenger logout
@app.route('/api/logout', methods=['POST'])
@jwt_required()
def logout_passenger():
    response = jsonify({"status": "Success", "message": "Successfully logged out."})
    unset_jwt_cookies(response)
    return response, 200

#get user profile
@app.route('/api/me', methods=['GET'])
@jwt_required()
def get_user_profile():
    cuurent_user = get_jwt_identity()

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        query = """
            SELECT id, email, passport, first_name, last_name, mobile, created_at FROM Passenger WHERE id = %s"""

        cursor.execute(query, (cuurent_user,))
        user_data = cursor.fetchone()

        if not user_data:
            return jsonify({
                'error': 'Profile data not found!'
            }), 404

        return jsonify({
            'status': "Success",
            'user_data': user_data
        })

    except Error as e:
        return jsonify({
            'error': 'Error Occured while fetching profile data',
            'details': str(e)
        }), 500

    finally:
        cursor.close()
        conn.close()
    
# Get flight schedules (Read API)
@app.route('/api/flights', methods=['GET'])
def get_flights():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute('SELECT * FROM vw_FlightAvailability;')
        flights = cursor.fetchall()
        return jsonify(flights), 200

    except Error as e:
        # Internal Server Error
        return jsonify({'Error': 'Database connection failed', 'details': str(e)}), 500 

    finally:
        cursor.close()
        conn.close()

# Search flights by origin and/or destination airport code (Read API)
# e.g. /api/search?origin=CMB&destination=DXB
@app.route('/api/search', methods=['GET'])
def search_flights():
    origin = request.args.get('origin', '').strip().upper()
    destination = request.args.get('destination', '').strip().upper()

    query = 'SELECT * FROM vw_FlightAvailability WHERE 1=1'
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

    except Error as e:
        return jsonify({'Error': 'Database connection failed', 'details': str(e)}), 500

    finally:
        cursor.close()
        conn.close()

# Book a flight
@app.route('/api/create-booking', methods=['POST'])
@jwt_required()
def create_booking():
    #get passenger id from JWT session
    passenger_id = get_jwt_identity()

    data = request.get_json()
    if not data:
        return jsonify({'error': 'request body must be a valid JSON'}), 400

    flight_id = data.get('flight_id')
    seat_numbers = data.get('seat_numbers')

    if not flight_id or not seat_numbers or not isinstance(seat_numbers, list):
        return jsonify({'error': "Missing required fields: 'flight_id' and 'seat_numbers' are mandatory. seat_numbers is an array"}), 400

    # seat_no = str(seat_no).strip().upper()
    
    seat_numbers = [str(s).strip().upper() for s in seat_numbers]
    quantity = len(seat_numbers)

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        #initialize ACID transaction 
        conn.start_transaction() 

        #InnoDB engine block row level locking to prevent concurrent bookings

        lock_query = """
            SELECT 
                f.id,
                f.base_fare,
                f.booked_seats,
                ac.capacity, 
                (ac.capacity - f.booked_seats) AS remaining_seats
            FROM Flight f JOIN Aircraft ac ON f.aircraft_id = ac.id
            WHERE f.id = %s
            FOR UPDATE"""

        cursor.execute(lock_query, (flight_id,))
        flight = cursor.fetchone()

        if not flight:
            conn.rollback()
            return jsonify({"error": f"Flight with ID {flight_id} does not exists"}), 404

        if flight['remaining_seats'] < quantity:
            conn.rollback()
            return jsonify({'error': f'Booking rejected: Only {flight["remaining_seats"]} seats left.', 'remaining_seats': flight['remaining_seats']}), 409

        #Pre-Insert collistion check'
        format_strings = ','.join(['%s'] * quantity)
        seat_check_query = f"""
            SELECT seat_no FROM Booking
            WHERE flight_id = %s AND status = 'CONFIRMED' AND seat_no IN ({format_strings}) FOR UPDATE """

        cursor.execute(seat_check_query, [flight_id] + seat_numbers)
        taken_seats = cursor.fetchall()

        if taken_seats:
            conn.rollback()
            taken_list = [s['seat_no'] for s in taken_seats]
            return jsonify({'error': f"Seats {taken_list} are already occupied on this flight."}), 409

        # pass_check_query = """
        #             SELECT id FROM Booking
        #             WHERE flight_id = %s AND passenger_id = %s AND status = 'CONFIRMED' FOR UPDATE """
        
        # cursor.execute(seat_check_query, (flight_id, passenger_id))

        # if cursor.fetchone():
        #     conn.rollback()
        #     return jsonify({'error': 'You already have an active booking on this flight'}), 409


        #Secure Booking Insertion
        insert_query = """
            INSERT INTO Booking (flight_id, passenger_id, seat_no, status) VALUES (%s, %s, %s, 'CONFIRMED')"""

        booking_data = [(flight_id, passenger_id, seat) for seat in seat_numbers]

        cursor.executemany(insert_query, booking_data)
        # new_booking_id = cursor.lastrowid

        #Atomic Commit
        conn.commit()

        return jsonify({
            'status': 'Success',
            'message': f'{quantity} seats booked successfully!',
            'data': {
                "flight_id": flight_id,
                "passenger_id": passenger_id,
                "seat_numbers": seat_numbers,
                "status": "CONFIRMED"
            }
        }), 201

    # except mysql.connector.IntegrityError as err:
    #     #UNIQUE Constraint Violation
    #     conn.rollback()
    #     if err.errno == 1062 :
    #         return jsonify({
    #             'error': 'Duplicate booking: You are already booked on this flight or seat taken'
    #         }),409

    #     return jsonify({'error': 'Database constraint violation.', 'details': str(err)}), 400

    except Error as e:
        conn.rollback()
        return jsonify({"error": "Transaction failed and rolled back.", "details": str(e)}), 500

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
                f.base_fare
            FROM Booking b 
            JOIN Passenger p ON b.passenger_id = p.id
            JOIN Flight f ON b.flight_id = f.id 
            JOIN Airport orig ON f.origin_code = orig.code
            JOIN Airport dest ON f.destination_code = dest.code
            WHERE b.flight_id = %s AND b.passenger_id = %s AND b.status = 'CONFIRMED';
        """

        cursor.execute(query, (flight_id, current_passenger_id))

        tickets = cursor.fetchall()

        if not tickets:
            return jsonify({'error': 'Booking not found or unauthorized access.'}), 404

        boarding_pass = tickets[0].copy()
        boarding_pass['seats'] = [
            {"booking_reference": t['booking_reference'], "seat_no": t['seat_no']} 
            for t in tickets
        ]
        # Clean up the single seat references from the root dictionary
        del boarding_pass['booking_reference']
        del boarding_pass['seat_no']

        return jsonify({"status": "Success", "data": boarding_pass}), 200

    except Error as e:
        return jsonify({"error": "Failed to fetch boarding pass", "details": str(e)}), 500    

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
        # Multi-table JOIN linking Booking, Flight, and Airport entities
        # Aggregates multi-seat reservations per flight for the UI
        query = """
            SELECT 
                b.flight_id,
                f.origin_code,
                orig.name AS origin_airport,
                orig.city AS origin_city,
                f.destination_code,
                dest.name AS destination_airport,
                dest.city AS destination_city,
                f.departure_time,
                f.arrival_time,
                f.base_fare,
                GROUP_CONCAT(b.id ORDER BY b.seat_no ASC) AS booking_ids,
                GROUP_CONCAT(b.seat_no ORDER BY b.seat_no ASC SEPARATOR ', ') AS seats,
                COUNT(b.id) AS seat_count,
                MAX(b.status) AS status,
                MAX(b.booking_date) AS latest_booking_date
            FROM Booking b
            JOIN Flight f ON b.flight_id = f.id
            JOIN Airport orig ON f.origin_code = orig.code
            JOIN Airport dest ON f.destination_code = dest.code
            WHERE b.passenger_id = %s
            GROUP BY 
                b.flight_id,
                f.origin_code,
                orig.name,
                orig.city,
                f.destination_code,
                dest.name,
                dest.city,
                f.departure_time,
                f.arrival_time,
                f.base_fare
            ORDER BY f.departure_time DESC;
        """
        cursor.execute(query, (current_passenger_id,))
        bookings = cursor.fetchall()

        # Format aggregated fields into clean lists for the React client
        for item in bookings:
            if item.get('booking_ids'):
                item['booking_ids'] = [int(bid) for bid in item['booking_ids'].split(',')]
            else:
                item['booking_ids'] = []

            if item.get('seats'):
                item['seats'] = [s.strip() for s in item['seats'].split(',')]
            else:
                item['seats'] = []

            # Compute total price for the trip (base_fare * seat_count)
            item['total_fare'] = float(item['base_fare']) * item['seat_count']

        return jsonify({
            "status": "Success",
            "count": len(bookings),
            "data": bookings
        }), 200

    except Error as e:
        return jsonify({
            "error": "Failed to fetch passenger booking history.",
            "details": str(e)
        }), 500

    finally:
        cursor.close()
        conn.close()

#cancel booking
@app.route('/api/cancel-booking', methods=['POST'])
def cancel_booking():
    data = request.json
    booking_ids = data.get('booking_ids')

    # input validation for missing data
    if not booking_ids or not isinstance(booking_ids, list) or len(booking_ids) == 0:
        # Bad Request
        return jsonify({'status': 'Error', 'Message': 'Booking IDs are required as an array!'}), 400 

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        conn.start_transaction()
        for b_id in booking_ids:
            cursor.callproc('CancelBooking', [b_id])

        conn.commit()

        return jsonify({
            'status': 'Success', 
            'message': f'{len(booking_ids)} bookings have been cancelled successfully!'
        }), 200

    except Error as e:
        conn.rollback()
        # Conflict
        return jsonify({'status': 'Error', 'message': str(e)}), 409 

    finally:
        cursor.close()
        conn.close()

#update profile
@app.route('/api/update-profile', methods=['POST'])
@jwt_required()
def update_profile():
    current_passenger_id = get_jwt_identity()

    data = request.json

    first_name = data.get('first_name')
    last_name = data.get('last_name')
    mobile = data.get('mobile')

    if not all (['first_name', 'last_name', 'mobile']):
        return jsonify({'error': 'First Name, Last Name and Mobile are requilred fields!'}),400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        conn.start_transaction()
        query = """
            UPDATE Passenger SET first_name = %s, last_name = %s, mobile = %s WHERE id = %s
        """
        cursor.execute(query, (first_name, last_name, mobile, current_passenger_id))

        conn.commit()
        return jsonify({'status': 'Success', 'details': 'Passenger profile updated successfully!'}),200
    
    except Error as e:
        conn.rollback()
        return jsonify({'error': 'Database error occured during update', 'details': str(e)}), 500

    finally:
        cursor.close()
        conn.close()

#forgot password (OTP)
def send_otp_email(recipient_email,  recipient_name, otp):
    #Authentication detials 
    sender_email = os.environ.get('SMTP_EMAIL')
    sender_password = os.environ.get('SMTP_PASSWORD')

    #Construct the email
    msg = EmailMessage()
    msg['Subject'] = 'Your Password Reset OTP - Airline Reservation System'
    msg['From'] = sender_email
    msg['To'] = recipient_email

    #email body
    msg.set_content(
        f"Hello {recipient_name},\n\n"
        f"You requested a password reset. your One-Time Password (OTP) is: {otp}\n\n"
        f"This OTP is valid for 15 minutes.\n"
        f"If you did not request this, please ignore this email safely.\n\n"
        f"Regards,\n"
        f"TEAM ARS"
    )

    #connect to SMTP server and send the OTP
    try:
        with smtplib.SMTP_SSL('smtp.gmail.com', 465) as smtp:
            smtp.login(sender_email, sender_password)
            smtp.send_message(msg)

    except Exception as e:
        print(f"Faild to send the email: {e}")
        raise e

@app.route('/api/forgot-password', methods=['POST'])
def forgot_password():
    email = request.json.get('email')

    if not email:
        return jsonify({'error': 'Email is required to send an OTP'}), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        conn.start_transaction()

        cursor.execute("SELECT id, first_name FROM Passenger WHERE email = %s", (email, ))

        user = cursor.fetchone()

        if not user:
            return jsonify({'error': 'There is no passenger account associated with this email to send OTP'})

        #Generate 6-digit OTP
        otp = ''.join([str(secrets.randbelow(10)) for _ in range(6)])
        expiry_time = datetime.now() + timedelta(minutes=15)

        otp_query = """
            UPDATE Passenger SET password_reset_otp = %s, otp_expiry = %s WHERE email = %s"""

        cursor.execute(otp_query, (otp, expiry_time, email))

        conn.commit()

        #send the OTP email
        send_otp_email(email, user['first_name'],otp)

        return jsonify({

            'status': 'Sucess',
            'message': 'OTP has been sent sucessfulluy!',
            'otp': str(otp),
            'expiry_time': str(expiry_time)
        })

    except Error as e:
        conn.rollback()
        return jsonify({'error' : 'Error Occured when OTP is sending', 'details': str(e)}), 500

    finally:
        cursor.close()
        conn.close()
    
#change password
@app.route('/api/change-password', methods=['POST'])
@jwt_required()
def change_password():
    current_user_id = get_jwt_identity()

    data = request.json
    otp = data.get('otp')
    current_password = data.get('current_password')
    new_password = data.get('new_password')

    #there are two diffrent paths in change password route
    #with OTP and without OTP
    #If there is an OTP, check OTP and update the new password on database
    #IF there is not OTP, check current password and update the new password database

    conn = get_db_connection()
    cursor = conn.cursor()

    if otp:
        try:
            conn.start_transaction()
            cursor.execute("SELECT id FROM Passenger WHERE id = %s AND password_reset_otp = %s AND otp_expiry > %s", (current_user_id, otp, datetime.now()))

            if not cursor.fetchone(): 
                return jsonify({'error': 'Invalid OTP!', 'message': 'Incorrect OTP or No OTP saved on database or OTP is expired'}), 400

            new_hashed_password = generate_password_hash(new_password)

            cursor.execute("UPDATE Passenger SET password_hash = %s WHERE id = %s", (new_hashed_password, current_user_id))

            conn.commit()

            return jsonify({'status': 'Success', 'details': 'Password has been reset sucessfully!'}), 200

        except Error as e:
            conn.rollback()
            return jsonify({'error' : 'Database error occured when update the password', 'details': str(e)}), 500
        
        finally:
            cursor.close()
            conn.close()

        

    else:
        if not all(['current_password', 'new_password']):
            return jsonify({'error': 'Current Password & New Password are required!'}), 400
    
        try:
            conn.start_transaction()
    
            if not current_user_id:
                return jsonify({'error': 'User profile not found!'}), 404
    
            cursor.execute("SELECT password_hash from Passenger WHERE id = %s", (current_user_id,))
            current_password_hash = cursor.fetchone()
    
            if not check_password_hash(current_password_hash[0], current_password):
                return jsonify({'error': 'Incorrect current password'}), 401
    
            new_hashed_password = generate_password_hash(new_password)
    
            update_query = """
                UPDATE Passenger SET password_hash = %s WHERE id = %s"""
    
            cursor.execute(update_query, (new_hashed_password, current_user_id))
            conn.commit()
            return jsonify({'status': 'Success', 'details': 'Password changed successfully!'}), 200

    
        except Error as e:
            conn.rollback()
            return jsonify({'error' : 'Database error occured when update the password', 'details': str(e)}), 500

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