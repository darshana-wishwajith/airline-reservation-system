import os
from flask import Flask, render_template, request, jsonify
import mysql.connector
from mysql.connector import Error
from dotenv import load_dotenv
from werkzeug.security import generate_password_hash, check_password_hash
from flask_jwt_extended import JWTManager, jwt_required, create_access_token, set_access_cookies, unset_jwt_cookies

# import db connection
from db import get_db_connection

load_dotenv()

app = Flask(__name__)
app.secret_key = os.environ.get("FLASK_SECRET_KEY", "super-secret")

#JWT Config
app.config['JWT_SECRET_KEY'] = os.environ.get("FLASK_SECRET_KEY", "super-secret")
app.config['JWT_TOKEN_LOCATION'] = ['cookies']
app.config['JWT_COOKIE_SECURE'] = False #HTTPS
app.config['JWT_COOKIE_CSRF_PROTECT'] = False
jwt = JWTManager(app)

# App Routes
@app.route('/')
def home():
    return render_template('index.html')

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

@app.route('/api/cancel-booking', methods=['POST'])
def cancel_booking():
    data = request.json
    booking_id = data.get('booking_id')

    # input validation for missing data
    if not booking_id:
        # Bad Request
        return jsonify({'status': 'Error', 'Message': 'Booking ID is required!'}), 400 

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        conn.start_transaction()
        cursor.callproc('CancelBooking', [booking_id])
        conn.commit()

        return jsonify({'status': 'Success', 'message': f'Booking {booking_id} is cancelled!'}), 200

    except Error as e:
        conn.rollback()
        # Conflict
        return jsonify({'status': 'Error', 'message': str(e)}), 409 

    finally:
        cursor.close()
        conn.close()
    
if __name__ == '__main__':
    port = int(os.environ.get('FLASK_RUN_PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=True)