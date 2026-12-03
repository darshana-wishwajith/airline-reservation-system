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

    # NFR-1.2: encrypted transport. With DB_SSL_CA set (e.g. the Azure MySQL
    # root certificate), the client refuses any connection that is not TLS
    # and verifies the server certificate. Azure also enforces
    # require_secure_transport=ON on the server side.
    ssl_ca = os.environ.get('DB_SSL_CA')
    if ssl_ca:
        options.update(ssl_ca=ssl_ca, ssl_verify_cert=True, ssl_disabled=False)

    try:
        return mysql.connector.connect(**options)
    except mysql.connector.Error as e:
        print(f"Can't Connect to Database : {e}")
        raise
