"""Opens a connection to the MySQL database using the DB_* settings."""
import os
import mysql.connector
from dotenv import load_dotenv

load_dotenv()


def get_db_connection():
    options = {
        'host': os.environ.get('DB_HOST'),
        'user': os.environ.get('DB_USER'),
        'password': os.environ.get('DB_PASSWORD'),
        'database': os.environ.get('DB_NAME'),
    }

    # Encrypted connection (TLS). When DB_SSL_CA points to the server's
    # certificate file (for example the Azure MySQL certificate), the
    # connection must use TLS and the server certificate is checked.
    # Azure MySQL also refuses connections that are not encrypted.
    ssl_ca = os.environ.get('DB_SSL_CA')
    if ssl_ca:
        options.update(ssl_ca=ssl_ca, ssl_verify_cert=True, ssl_disabled=False)

    try:
        return mysql.connector.connect(**options)
    except mysql.connector.Error as e:
        print(f"Can't connect to the database: {e}")
        raise
