import os
from flask import Flask, render_template, request, jsonify
import mysql.connector
from mysql.connector import Error
from dotenv import load_dotenv

# import db connection
from db import get_db_connection

load_dotenv()

app = Flask(__name__)
app.secret_key = os.environ.get("FLASK_SECRET_KEY")

# App Routes
@app.route('/')
def home():
    return render_template('index.html')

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
    booking_id = request.form.get('booking_id')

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