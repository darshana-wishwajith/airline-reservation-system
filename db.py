import os
import mysql.connector
from dotenv import load_dotenv

load_dotenv()

def get_db_connection():
    try:
        connection = mysql.connector.connect(
            host = os.environ.get('DB_HOST'),
            user = os.environ.get('DB_USER'),
            password = os.environ.get('DB_PASSWORD'),
            database = os.environ.get('DB_NAME')
        )

        return connection
    except mysql.connector.Error as e:
        print(f"Can't Connect to Database : {e}")
        raise