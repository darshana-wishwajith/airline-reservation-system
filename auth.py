"""
Accounts and login for the SkyTrust Airline Reservation System.

- Sign up with email and password, then confirm the email with a 6-digit code
- Log in and log out. The login token (JWT) is kept in an HttpOnly cookie,
  and a CSRF token protects every request that changes data.
- Sign in with Google
- Forgot password: a 6-digit code is emailed. Codes are stored hashed,
  expire after 10 minutes and allow only 5 tries.
- Changing the password signs out every other device (User.token_version)
- Rate limits slow down password guessing and spam

The routes are under /api/auth/. A few also answer on a shorter path
(for example /api/login) so older links keep working.
"""
import hashlib
import hmac
import logging
import os
import re
import secrets
import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from functools import wraps

import mysql.connector
from mysql.connector import Error
from flask import Blueprint, current_app, jsonify, request
from flask_jwt_extended import (
    JWTManager,
    create_access_token,
    create_refresh_token,
    get_jwt_identity,
    jwt_required,
    set_access_cookies,
    set_refresh_cookies,
    unset_jwt_cookies,
)
from flask_limiter import Limiter
from werkzeug.security import check_password_hash, generate_password_hash

from db import get_db_connection

log = logging.getLogger(__name__)

APP_ENV = os.environ.get("APP_ENV", "production").lower()
IS_DEV = APP_ENV == "development"

OTP_TTL = timedelta(minutes=10)
OTP_MAX_ATTEMPTS = 5

# Hash of a random password. It is checked when the email is unknown, so a
# failed login takes the same time whether or not the account exists.
_DUMMY_HASH = generate_password_hash(secrets.token_urlsafe(16))


# ---------------------------------------------------------------------------
# Rate limiting
# ---------------------------------------------------------------------------
def client_ip():
    """The visitor's IP address. Behind Vercel and Azure it is the first
    address in the X-Forwarded-For header."""
    forwarded = request.headers.get("X-Forwarded-For", "")
    ip = forwarded.split(",")[0].strip() if forwarded else (request.remote_addr or "unknown")
    # Azure can add ":port" after an IPv4 address
    if ip.count(":") == 1:
        ip = ip.split(":")[0]
    return ip


def email_key():
    data = request.get_json(silent=True) or {}
    return "email:" + str(data.get("email", "")).strip().lower()


limiter = Limiter(key_func=client_ip, storage_uri="memory://", headers_enabled=True)


# ---------------------------------------------------------------------------
# Setup (called from app.py)
# ---------------------------------------------------------------------------
def init_auth(app):
    secret = os.environ.get("JWT_SECRET_KEY") or os.environ.get("FLASK_SECRET_KEY")
    if not secret:
        if not IS_DEV:
            raise RuntimeError(
                "JWT_SECRET_KEY (or FLASK_SECRET_KEY) must be set. "
                "The server will not start with a secret that is easy to guess."
            )
        secret = "local-development-only-secret-do-not-use-in-production"
        log.warning("Using the insecure development JWT secret (APP_ENV=development).")

    app.secret_key = secret
    app.config.update(
        JWT_SECRET_KEY=secret,
        JWT_TOKEN_LOCATION=["cookies"],
        JWT_ACCESS_TOKEN_EXPIRES=timedelta(minutes=15),
        JWT_REFRESH_TOKEN_EXPIRES=timedelta(days=7),
        # The website and /api are on the same domain, so Lax cookies work
        JWT_COOKIE_SAMESITE="Lax",
        JWT_COOKIE_SECURE=os.environ.get("JWT_COOKIE_SECURE", "false").lower() == "true",
        # Stay signed in after the browser is closed, until the refresh token expires
        JWT_SESSION_COOKIE=False,
        # The refresh token cookie is only sent to the /api/auth/ routes
        JWT_REFRESH_COOKIE_PATH="/api/auth/",
        # CSRF protection: the React app reads the csrf_access_token cookie
        # and sends it back in the X-CSRF-TOKEN header
        JWT_COOKIE_CSRF_PROTECT=True,
    )

    jwt = JWTManager(app)

    @jwt.token_in_blocklist_loader
    def token_revoked(_jwt_header, jwt_payload):
        """A token stops working when the password was changed or reset
        (token_version went up) or the account was deleted."""
        conn = get_db_connection()
        cursor = conn.cursor()
        try:
            cursor.execute("SELECT token_version FROM User WHERE id = %s", (jwt_payload["sub"],))
            row = cursor.fetchone()
            return row is None or row[0] != jwt_payload.get("tv")
        finally:
            cursor.close()
            conn.close()

    @jwt.revoked_token_loader
    def revoked_response(_h, _p):
        return jsonify({"error": "Your session has ended. Please sign in again.", "code": "session_revoked"}), 401

    @jwt.expired_token_loader
    def expired_response(_h, _p):
        return jsonify({"error": "Your session has expired.", "code": "token_expired"}), 401

    @jwt.unauthorized_loader
    def missing_token_response(reason):
        return jsonify({"error": "Please sign in to continue.", "code": "unauthorized", "details": reason}), 401

    @jwt.invalid_token_loader
    def invalid_token_response(reason):
        return jsonify({"error": "Invalid session. Please sign in again.", "code": "invalid_token"}), 401

    limiter.init_app(app)

    @app.errorhandler(429)
    def too_many_requests(_e):
        return jsonify({"error": "Too many attempts. Please wait a moment and try again.", "code": "rate_limited"}), 429

    app.register_blueprint(auth_bp)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$")
NAME_RE = re.compile(r"^[A-Za-zÀ-ÖØ-öø-ÿ' .-]{1,50}$")
MOBILE_RE = re.compile(r"^\+?[0-9]{7,14}$")
PASSPORT_RE = re.compile(r"^[A-Za-z0-9]{5,20}$")


def _json():
    return request.get_json(silent=True) or {}


def _clean_email(value):
    return str(value or "").strip().lower()


def validate_password(password):
    if not isinstance(password, str) or len(password) < 8:
        return "Password must be at least 8 characters."
    if len(password) > 128:
        return "Password must be at most 128 characters."
    if password.isdigit() or password.isalpha():
        return "Password must contain both letters and numbers or symbols."
    return None


def validate_profile_fields(data, require_identity_docs=True):
    """Check name, mobile and passport. Returns (cleaned values, error message)."""
    first_name = str(data.get("first_name", "")).strip()
    last_name = str(data.get("last_name", "")).strip()
    mobile = re.sub(r"[\s-]", "", str(data.get("mobile", "")))
    passport = str(data.get("passport", "")).strip().upper()

    if not NAME_RE.match(first_name) or not NAME_RE.match(last_name):
        return None, "Please enter a valid first and last name."
    if require_identity_docs or mobile:
        if not MOBILE_RE.match(mobile):
            return None, "Please enter a valid mobile number (digits only, optional leading +)."
    if require_identity_docs or passport:
        if not PASSPORT_RE.match(passport):
            return None, "Please enter a valid passport number (5-20 letters or digits)."
    return {"first_name": first_name, "last_name": last_name, "mobile": mobile or None, "passport": passport or None}, None


def _otp_hash(user_id, purpose, code):
    key = current_app.config["JWT_SECRET_KEY"].encode()
    return hmac.new(key, f"{user_id}:{purpose}:{code}".encode(), hashlib.sha256).hexdigest()


def issue_otp(cursor, user_id, purpose):
    """Make a new 6-digit code, save only its hash, and return the code."""
    code = f"{secrets.randbelow(1_000_000):06d}"
    cursor.execute(
        "UPDATE User SET otp_hash = %s, otp_purpose = %s, otp_expiry = %s, otp_attempts = 0 WHERE id = %s",
        (_otp_hash(user_id, purpose, code), purpose, datetime.now() + OTP_TTL, user_id),
    )
    return code


def check_otp(conn, cursor, user, purpose, code):
    """Check a code the user typed. Wrong codes are counted.
    Returns True if it is correct (the code is then cleared)."""
    code = str(code or "").strip()
    usable = (
        user.get("otp_hash")
        and user.get("otp_purpose") == purpose
        and user.get("otp_expiry")
        and user["otp_expiry"] > datetime.now()
        and user.get("otp_attempts", 0) < OTP_MAX_ATTEMPTS
    )
    if usable and re.fullmatch(r"\d{6}", code) and hmac.compare_digest(
        user["otp_hash"], _otp_hash(user["id"], purpose, code)
    ):
        cursor.execute(
            "UPDATE User SET otp_hash = NULL, otp_purpose = NULL, otp_expiry = NULL, otp_attempts = 0 WHERE id = %s",
            (user["id"],),
        )
        return True

    if usable:
        cursor.execute("UPDATE User SET otp_attempts = otp_attempts + 1 WHERE id = %s", (user["id"],))
        conn.commit()
    return False


def send_email(recipient, subject, body):
    sender = os.environ.get("SMTP_EMAIL")
    password = os.environ.get("SMTP_PASSWORD")
    if not sender or not password:
        if IS_DEV:
            log.warning("SMTP not configured; email to %s not sent.\n--- %s ---\n%s", recipient, subject, body)
            print(f"\n[DEV EMAIL] To: {recipient}\nSubject: {subject}\n{body}\n", flush=True)
            return
        raise RuntimeError("SMTP_EMAIL / SMTP_PASSWORD are not configured")

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = sender
    msg["To"] = recipient
    msg.set_content(body)
    with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=15) as smtp:
        try:
            smtp.login(sender, password)
        except (smtplib.SMTPAuthenticationError, smtplib.SMTPServerDisconnected) as exc:
            # Gmail closes the connection when the app password is wrong
            raise RuntimeError(
                "Gmail rejected SMTP_EMAIL / SMTP_PASSWORD. Use a 16-letter App Password "
                "created for that same Google account (2-Step Verification must be on)."
            ) from exc
        smtp.send_message(msg)


def send_code_email(recipient, name, code, purpose):
    if purpose == "verify":
        subject = "Verify your email - SkyTrust Airline Reservation System"
        intro = "Welcome aboard! Use this code to verify your email address:"
    else:
        subject = "Your password reset code - SkyTrust Airline Reservation System"
        intro = "You asked to reset your password. Use this code:"
    send_email(
        recipient,
        subject,
        f"Hello {name},\n\n{intro}\n\n    {code}\n\n"
        f"The code expires in {int(OTP_TTL.total_seconds() // 60)} minutes.\n"
        "If you did not request this, you can safely ignore this email.\n\n"
        "Regards,\nTEAM ARS",
    )


def _public_user(user):
    return {
        "id": user["id"],
        "email": user["email"],
        "first_name": user["first_name"],
        "last_name": user["last_name"],
        "mobile": user.get("mobile"),
        "passport": user.get("passport"),
        "created_at": user.get("created_at"),
        "email_verified": bool(user.get("email_verified")),
        "has_password": bool(user.get("password_hash")),
        "google_linked": bool(user.get("google_sub")),
        "profile_complete": bool(user.get("passport") and user.get("mobile")),
        "role": user.get("role") or "PASSENGER",
        "is_admin": user.get("role") == "ADMIN",
        "wallet_balance": float(user.get("wallet_balance") or 0),
    }


def admin_required(fn):
    """Only lets a signed-in user whose role is ADMIN use the route.
    The role is read from the database on every request."""
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        conn = get_db_connection()
        cursor = conn.cursor()
        try:
            cursor.execute("SELECT role FROM User WHERE id = %s", (get_jwt_identity(),))
            row = cursor.fetchone()
        except Error:
            return _server_error("admin-check")
        finally:
            cursor.close()
            conn.close()
        if not row or row[0] != "ADMIN":
            return jsonify({"error": "Administrator access is required.", "code": "forbidden"}), 403
        return fn(*args, **kwargs)
    return wrapper


def _fetch_user(cursor, *, user_id=None, email=None, google_sub=None):
    if user_id is not None:
        cursor.execute("SELECT * FROM User WHERE id = %s", (user_id,))
    elif email is not None:
        cursor.execute("SELECT * FROM User WHERE email = %s", (email,))
    else:
        cursor.execute("SELECT * FROM User WHERE google_sub = %s", (google_sub,))
    return cursor.fetchone()


def _login_response(user, status=200, message=None):
    """Sign the user in: set new access and refresh token cookies."""
    claims = {"tv": user.get("token_version", 0)}
    response = jsonify({
        "status": "Success",
        "message": message or f"Welcome back, {user['first_name']}!",
        "user": _public_user(user),
    })
    set_access_cookies(response, create_access_token(identity=str(user["id"]), additional_claims=claims))
    set_refresh_cookies(response, create_refresh_token(identity=str(user["id"]), additional_claims=claims))
    return response, status


def _server_error(context):
    log.exception("Auth error: %s", context)
    return jsonify({"error": "Something went wrong. Please try again."}), 500


GENERIC_CODE_ERROR = "That code is invalid or has expired. Request a new one and try again."


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
auth_bp = Blueprint("auth", __name__, url_prefix="/api")


@auth_bp.route("/auth/signup", methods=["POST"])
@auth_bp.route("/register", methods=["POST"])
@limiter.limit("5 per minute; 20 per hour")
@limiter.limit("3 per 10 minutes", key_func=email_key)
def signup():
    data = _json()
    email = _clean_email(data.get("email"))
    password = data.get("password")

    if not EMAIL_RE.match(email) or len(email) > 100:
        return jsonify({"error": "Please enter a valid email address."}), 400
    password_error = validate_password(password)
    if password_error:
        return jsonify({"error": password_error}), 400
    profile, profile_error = validate_profile_fields(data, require_identity_docs=True)
    if profile_error:
        return jsonify({"error": profile_error}), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        conn.start_transaction()
        existing = _fetch_user(cursor, email=email)

        if existing and (existing["email_verified"] or existing["google_sub"]):
            conn.rollback()
            return jsonify({"error": "An account with this email already exists. Try signing in instead.", "code": "email_taken"}), 409

        password_hash = generate_password_hash(password)
        if existing:
            # An account that was never verified can be signed up again,
            # because only the real owner of the email can verify it
            cursor.execute(
                """UPDATE User SET password_hash = %s, first_name = %s, last_name = %s,
                   mobile = %s, passport = %s, email_verified = 0 WHERE id = %s""",
                (password_hash, profile["first_name"], profile["last_name"], profile["mobile"], profile["passport"], existing["id"]),
            )
            user_id = existing["id"]
        else:
            cursor.execute(
                """INSERT INTO User (email, password_hash, first_name, last_name, mobile, passport, email_verified)
                   VALUES (%s, %s, %s, %s, %s, %s, 0)""",
                (email, password_hash, profile["first_name"], profile["last_name"], profile["mobile"], profile["passport"]),
            )
            user_id = cursor.lastrowid

        code = issue_otp(cursor, user_id, "verify")
        conn.commit()
    except mysql.connector.IntegrityError:
        conn.rollback()
        return jsonify({"error": "That mobile number or passport is already registered to another account.", "code": "duplicate_identity"}), 409
    except Error:
        conn.rollback()
        return _server_error("signup")
    finally:
        cursor.close()
        conn.close()

    try:
        send_code_email(email, profile["first_name"], code, "verify")
    except Exception:
        log.exception("Failed to send verification email")
        return jsonify({"error": "Your account was created, but we couldn't send the verification email. Use 'Resend code' to try again.", "code": "email_failed", "email": email}), 502

    return jsonify({
        "status": "Success",
        "message": "We sent a 6-digit verification code to your email.",
        "email": email,
        "verification_required": True,
    }), 201


@auth_bp.route("/auth/verify-email", methods=["POST"])
@limiter.limit("10 per minute")
@limiter.limit("10 per 10 minutes", key_func=email_key)
def verify_email():
    data = _json()
    email = _clean_email(data.get("email"))

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        conn.start_transaction()
        user = _fetch_user(cursor, email=email)
        if not user or not check_otp(conn, cursor, user, "verify", data.get("code")):
            conn.rollback()
            return jsonify({"error": GENERIC_CODE_ERROR, "code": "invalid_code"}), 400

        cursor.execute("UPDATE User SET email_verified = 1 WHERE id = %s", (user["id"],))
        conn.commit()
        user["email_verified"] = 1
        return _login_response(user, message=f"Email verified. Welcome, {user['first_name']}!")
    except Error:
        conn.rollback()
        return _server_error("verify-email")
    finally:
        cursor.close()
        conn.close()


@auth_bp.route("/auth/resend-verification", methods=["POST"])
@limiter.limit("5 per minute")
@limiter.limit("3 per 10 minutes", key_func=email_key)
def resend_verification():
    email = _clean_email(_json().get("email"))
    generic = jsonify({"status": "Success", "message": "If that account is waiting for verification, a new code is on its way."})

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        conn.start_transaction()
        user = _fetch_user(cursor, email=email)
        if not user or user["email_verified"]:
            conn.rollback()
            return generic, 200
        code = issue_otp(cursor, user["id"], "verify")
        conn.commit()
    except Error:
        conn.rollback()
        return _server_error("resend-verification")
    finally:
        cursor.close()
        conn.close()

    try:
        send_code_email(email, user["first_name"], code, "verify")
    except Exception:
        log.exception("Failed to resend verification email")
    return generic, 200


@auth_bp.route("/auth/login", methods=["POST"])
@auth_bp.route("/login", methods=["POST"])
@limiter.limit("10 per minute; 50 per hour")
@limiter.limit("5 per minute; 20 per hour", key_func=email_key)
def login():
    return _password_login(admin_portal=False)


@auth_bp.route("/auth/admin/login", methods=["POST"])
@limiter.limit("5 per minute; 20 per hour")
@limiter.limit("5 per minute; 20 per hour", key_func=email_key)
def admin_login():
    """Login for the admin console. Only ADMIN accounts can sign in here."""
    return _password_login(admin_portal=True)


ADMIN_ACCOUNT_ERROR = {
    "error": "This is an administrator account. Please sign in through the admin console.",
    "code": "admin_account",
}


def _password_login(admin_portal):
    data = _json()
    email = _clean_email(data.get("email"))
    password = data.get("password")

    if not email or not isinstance(password, str) or not password:
        return jsonify({"error": "Email and password are required."}), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        user = _fetch_user(cursor, email=email)
        stored_hash = user["password_hash"] if user and user["password_hash"] else _DUMMY_HASH
        password_ok = check_password_hash(stored_hash, password)
        is_admin = bool(user) and user.get("role") == "ADMIN"

        # The admin login gives the same answer for a wrong password and for a
        # passenger account, so it doesn't reveal which emails belong to admins.
        if not user or not user["password_hash"] or not password_ok or (admin_portal and not is_admin):
            message = "Incorrect administrator credentials." if admin_portal else "Incorrect email or password."
            return jsonify({"error": message, "code": "invalid_credentials"}), 401

        if is_admin and not admin_portal:
            return jsonify(ADMIN_ACCOUNT_ERROR), 403

        if not user["email_verified"]:
            return jsonify({
                "error": "Please verify your email before signing in.",
                "code": "email_not_verified",
                "email": email,
            }), 403

        return _login_response(user)
    except Error:
        return _server_error("login")
    finally:
        cursor.close()
        conn.close()


def _verify_google_credential():
    """Check the Google sign-in token sent by the browser.
    Returns (Google account info, None) or (None, error response)."""
    client_id = os.environ.get("GOOGLE_CLIENT_ID")
    if not client_id:
        return None, (jsonify({"error": "Google sign-in is not configured on the server."}), 503)

    credential = _json().get("credential")
    if not credential:
        return None, (jsonify({"error": "Missing Google credential."}), 400)

    try:
        from google.auth.transport import requests as google_requests
        from google.oauth2 import id_token

        info = id_token.verify_oauth2_token(credential, google_requests.Request(), client_id)
    except ValueError:
        return None, (jsonify({"error": "Google sign-in failed. Please try again."}), 401)

    if not info.get("email_verified"):
        return None, (jsonify({"error": "Your Google account email is not verified."}), 401)
    return info, None


@auth_bp.route("/auth/google", methods=["POST"])
@limiter.limit("10 per minute")
def google_login():
    info, failure = _verify_google_credential()
    if failure:
        return failure

    google_sub = info["sub"]
    email = _clean_email(info.get("email"))
    first_name = (info.get("given_name") or email.split("@")[0])[:50]
    last_name = (info.get("family_name") or "")[:50]

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        conn.start_transaction()
        user = _fetch_user(cursor, google_sub=google_sub)

        if not user:
            existing = _fetch_user(cursor, email=email)
            if existing:
                # Link Google to the existing account. If that account never
                # verified its email, we can't be sure its password was set by
                # this person, so the password is removed.
                if existing["email_verified"]:
                    cursor.execute("UPDATE User SET google_sub = %s WHERE id = %s", (google_sub, existing["id"]))
                else:
                    cursor.execute(
                        """UPDATE User SET google_sub = %s, email_verified = 1, password_hash = NULL,
                           token_version = token_version + 1 WHERE id = %s""",
                        (google_sub, existing["id"]),
                    )
                user_id = existing["id"]
            else:
                cursor.execute(
                    """INSERT INTO User (email, first_name, last_name, google_sub, email_verified)
                       VALUES (%s, %s, %s, %s, 1)""",
                    (email, first_name, last_name, google_sub),
                )
                user_id = cursor.lastrowid
            user = _fetch_user(cursor, user_id=user_id)

        conn.commit()
        if user.get("role") == "ADMIN":
            # Admin accounts must use the admin console login
            return jsonify(ADMIN_ACCOUNT_ERROR), 403
        return _login_response(user, message=f"Welcome, {user['first_name']}!")
    except Error:
        conn.rollback()
        return _server_error("google")
    finally:
        cursor.close()
        conn.close()


@auth_bp.route("/auth/admin/google", methods=["POST"])
@limiter.limit("5 per minute; 20 per hour")
def admin_google_login():
    """Google sign-in for the admin console.

    It never creates an account. The Google account must already belong to
    an ADMIN user (already linked, or with the same verified email, which is
    then linked). Any other Google account is refused.
    """
    info, failure = _verify_google_credential()
    if failure:
        return failure

    google_sub = info["sub"]
    email = _clean_email(info.get("email"))
    refusal = jsonify({
        "error": "This Google account does not have administrator access.",
        "code": "invalid_credentials",
    }), 401

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        conn.start_transaction()
        user = _fetch_user(cursor, google_sub=google_sub)
        if not user:
            existing = _fetch_user(cursor, email=email)
            if existing and existing.get("role") == "ADMIN" and existing["email_verified"] and not existing.get("google_sub"):
                cursor.execute("UPDATE User SET google_sub = %s WHERE id = %s", (google_sub, existing["id"]))
                user = _fetch_user(cursor, user_id=existing["id"])

        if not user or user.get("role") != "ADMIN":
            conn.rollback()
            return refusal

        conn.commit()
        return _login_response(user, message=f"Welcome, {user['first_name']}!")
    except Error:
        conn.rollback()
        return _server_error("admin google")
    finally:
        cursor.close()
        conn.close()


@auth_bp.route("/auth/refresh", methods=["POST"])
@limiter.limit("30 per minute")
@jwt_required(refresh=True)
def refresh():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        user = _fetch_user(cursor, user_id=get_jwt_identity())
        if not user:
            return jsonify({"error": "Account not found."}), 401
        response = jsonify({"status": "Success"})
        set_access_cookies(
            response,
            create_access_token(identity=str(user["id"]), additional_claims={"tv": user["token_version"]}),
        )
        return response, 200
    except Error:
        return _server_error("refresh")
    finally:
        cursor.close()
        conn.close()


@auth_bp.route("/auth/logout", methods=["POST"])
@auth_bp.route("/logout", methods=["POST"])
def logout():
    # No login needed, so an expired session can still sign out
    response = jsonify({"status": "Success", "message": "You have been signed out."})
    unset_jwt_cookies(response)
    return response, 200


@auth_bp.route("/auth/me", methods=["GET"])
@auth_bp.route("/me", methods=["GET"])
@jwt_required()
def me():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        user = _fetch_user(cursor, user_id=get_jwt_identity())
        if not user:
            return jsonify({"error": "Profile not found."}), 404
        public = _public_user(user)
        return jsonify({"status": "Success", "user": public, "user_data": public}), 200
    except Error:
        return _server_error("me")
    finally:
        cursor.close()
        conn.close()


@auth_bp.route("/auth/complete-profile", methods=["POST"])
@auth_bp.route("/update-profile", methods=["POST"])
@limiter.limit("10 per minute")
@jwt_required()
def update_profile():
    """Update name and mobile, and add a passport number if there is none yet.
    Google accounts need a passport before their first booking.
    Once saved, the passport number can't be changed."""
    data = _json()
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        conn.start_transaction()
        user = _fetch_user(cursor, user_id=get_jwt_identity())
        if not user:
            conn.rollback()
            return jsonify({"error": "Profile not found."}), 404

        merged = {
            "first_name": data.get("first_name", user["first_name"]),
            "last_name": data.get("last_name", user["last_name"]),
            "mobile": data.get("mobile", user["mobile"] or ""),
            "passport": user["passport"] or data.get("passport", ""),
        }
        profile, error = validate_profile_fields(merged, require_identity_docs=True)
        if error:
            conn.rollback()
            return jsonify({"error": error}), 400

        cursor.execute(
            "UPDATE User SET first_name = %s, last_name = %s, mobile = %s, passport = %s WHERE id = %s",
            (profile["first_name"], profile["last_name"], profile["mobile"], profile["passport"], user["id"]),
        )
        conn.commit()
        user.update(profile)
        return jsonify({"status": "Success", "message": "Profile updated.", "user": _public_user(user)}), 200
    except mysql.connector.IntegrityError:
        conn.rollback()
        return jsonify({"error": "That mobile number or passport is already registered to another account."}), 409
    except Error:
        conn.rollback()
        return _server_error("update-profile")
    finally:
        cursor.close()
        conn.close()


@auth_bp.route("/auth/forgot-password", methods=["POST"])
@auth_bp.route("/forgot-password", methods=["POST"])
@limiter.limit("5 per minute; 20 per hour")
@limiter.limit("3 per 15 minutes", key_func=email_key)
def forgot_password():
    email = _clean_email(_json().get("email"))
    # Same answer whether or not the account exists, so it can't be used
    # to find out which emails have accounts
    generic = jsonify({
        "status": "Success",
        "message": "If an account exists for that email, we've sent a 6-digit reset code.",
    })
    if not EMAIL_RE.match(email):
        return jsonify({"error": "Please enter a valid email address."}), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        conn.start_transaction()
        user = _fetch_user(cursor, email=email)
        if not user:
            conn.rollback()
            return generic, 200
        code = issue_otp(cursor, user["id"], "reset")
        conn.commit()
    except Error:
        conn.rollback()
        return _server_error("forgot-password")
    finally:
        cursor.close()
        conn.close()

    try:
        send_code_email(email, user["first_name"], code, "reset")
    except Exception:
        log.exception("Failed to send reset email")
    return generic, 200


@auth_bp.route("/auth/reset-password", methods=["POST"])
@limiter.limit("10 per minute")
@limiter.limit("10 per 15 minutes", key_func=email_key)
def reset_password():
    data = _json()
    email = _clean_email(data.get("email"))
    new_password = data.get("new_password")

    password_error = validate_password(new_password)
    if password_error:
        return jsonify({"error": password_error}), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        conn.start_transaction()
        user = _fetch_user(cursor, email=email)
        if not user or not check_otp(conn, cursor, user, "reset", data.get("otp")):
            conn.rollback()
            return jsonify({"error": GENERIC_CODE_ERROR, "code": "invalid_code"}), 400

        # The code proves the user owns the email. Every session is signed out.
        cursor.execute(
            """UPDATE User SET password_hash = %s, email_verified = 1,
               token_version = token_version + 1 WHERE id = %s""",
            (generate_password_hash(new_password), user["id"]),
        )
        conn.commit()
        return jsonify({"status": "Success", "message": "Your password has been reset. Please sign in."}), 200
    except Error:
        conn.rollback()
        return _server_error("reset-password")
    finally:
        cursor.close()
        conn.close()


@auth_bp.route("/auth/change-password", methods=["POST"])
@auth_bp.route("/change-password", methods=["POST"])
@limiter.limit("5 per minute")
@jwt_required()
def change_password():
    data = _json()
    current_password = data.get("current_password")
    new_password = data.get("new_password")

    password_error = validate_password(new_password)
    if password_error:
        return jsonify({"error": password_error}), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        conn.start_transaction()
        user = _fetch_user(cursor, user_id=get_jwt_identity())
        if not user:
            conn.rollback()
            return jsonify({"error": "Profile not found."}), 404

        # A Google-only account has no password yet, so it can set one without
        # entering a current password
        if user["password_hash"]:
            if not isinstance(current_password, str) or not check_password_hash(user["password_hash"], current_password):
                conn.rollback()
                return jsonify({"error": "Your current password is incorrect."}), 401

        cursor.execute(
            "UPDATE User SET password_hash = %s, token_version = token_version + 1 WHERE id = %s",
            (generate_password_hash(new_password), user["id"]),
        )
        conn.commit()

        # Other devices are signed out; this one gets new tokens and stays signed in
        user["token_version"] += 1
        user["password_hash"] = "set"
        return _login_response(user, message="Password changed. Other devices have been signed out.")
    except Error:
        conn.rollback()
        return _server_error("change-password")
    finally:
        cursor.close()
        conn.close()
