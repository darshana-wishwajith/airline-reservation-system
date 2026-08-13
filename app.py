import os
from flask import Flask
import mysql.connector
from mysql.connector import Error

app = Flask(__name__)

@app.route('/')
def check_connection():
    try:
        # Connect to MySQL using the environment variables defined in docker-compose.yml
        connection = mysql.connector.connect(
            host=os.environ.get('DB_HOST', 'localhost'),
            user=os.environ.get('DB_USER', 'root'),
            password=os.environ.get('DB_PASSWORD', 'rootpassword'),
            database=os.environ.get('DB_NAME', 'airline_db')
        )
        
        if connection.is_connected():
            db_info = connection.get_server_info()
            cursor = connection.cursor()
            
            # Fetch the current database name to prove we are inside airline_db
            cursor.execute("SELECT DATABASE();")
            record = cursor.fetchone()
            
            return (
                f"<h1>✅ Success!</h1>"
                f"<p><strong>Flask Status:</strong> Running perfectly on port 5000.</p>"
                f"<p><strong>MySQL Status:</strong> Connected to MySQL Server v{db_info}.</p>"
                f"<p><strong>Active Database:</strong> {record[0]}</p>"
            )
            
    except Error as e:
        return f"<h1>❌ Connection Failed</h1><p>Error: {e}</p>"
        
    finally:
        # Always close the connection to prevent memory leaks
        if 'connection' in locals() and connection.is_connected():
            cursor.close()
            connection.close()

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)