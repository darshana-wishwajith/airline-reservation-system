-- =====================================================================
-- 01_schema.sql
-- Creates the database and all 9 tables, with their keys, constraints
-- and indexes.
--
-- CREATE TABLE IF NOT EXISTS skips tables that already exist, so this
-- script can be run again on a database that has data in it. It never
-- drops or empties a table.
-- =====================================================================
CREATE DATABASE IF NOT EXISTS ars_db;
USE ars_db;


-- Airports (IATA code, e.g. CMB)
CREATE TABLE IF NOT EXISTS Airport(

  code VARCHAR(3) PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  city VARCHAR(50) NOT NULL

) ENGINE=InnoDB;


-- Aircraft models and how many seats each one has
CREATE TABLE IF NOT EXISTS Aircraft(

  id INT AUTO_INCREMENT PRIMARY KEY,
  model VARCHAR(50) NOT NULL,
  capacity INT NOT NULL CHECK (capacity > 0)

) ENGINE=InnoDB;


-- Every account: passengers and administrators (role column)
CREATE TABLE IF NOT EXISTS User(

  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(100) NOT NULL UNIQUE,
  -- passport, mobile and password are empty for a new Google account
  -- until the user completes their profile
  passport VARCHAR(20) NULL UNIQUE,
  first_name VARCHAR(50) NOT NULL,
  last_name VARCHAR(50) NOT NULL,
  mobile VARCHAR(15) NULL UNIQUE,
  password_hash VARCHAR(255) NULL DEFAULT NULL,
  -- Google account ID, set when the user signs in with Google
  google_sub VARCHAR(255) NULL DEFAULT NULL,
  email_verified TINYINT(1) NOT NULL DEFAULT 0,
  role ENUM('PASSENGER','ADMIN') NOT NULL DEFAULT 'PASSENGER',
  -- Always equals the sum of this user's Wallet_Transaction rows.
  -- Only the trg_AfterWalletTransactionInsert trigger changes it.
  wallet_balance DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  -- Increased when the password changes, which signs out old sessions
  token_version INT NOT NULL DEFAULT 0,
  -- One-time code for email verification or password reset (stored hashed)
  otp_hash VARCHAR(64) NULL DEFAULT NULL,
  otp_purpose VARCHAR(16) NULL DEFAULT NULL,
  otp_expiry DATETIME NULL DEFAULT NULL,
  otp_attempts INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  UNIQUE KEY uq_passenger_google_sub (google_sub),
  INDEX idx_passenger_email (email),
  CONSTRAINT chk_wallet_non_negative CHECK (wallet_balance >= 0)

) ENGINE=InnoDB;


-- One scheduled flight
CREATE TABLE IF NOT EXISTS Flight(

  id INT AUTO_INCREMENT PRIMARY KEY,
  aircraft_id INT NOT NULL,
  origin_code VARCHAR(3) NOT NULL,
  destination_code VARCHAR(3) NOT NULL,
  departure_time DATETIME NOT NULL,
  arrival_time DATETIME NOT NULL,
  base_fare DECIMAL(10,2) NOT NULL CHECK (base_fare > 0),
  -- Number of confirmed seats. Kept up to date by the
  -- trg_AfterBookingInsert trigger and the CancelBooking procedure.
  booked_seats INT DEFAULT 0 CHECK (booked_seats >= 0),

  FOREIGN KEY (aircraft_id) REFERENCES Aircraft(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY (origin_code) REFERENCES Airport(code) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (destination_code) REFERENCES Airport(code) ON DELETE RESTRICT ON UPDATE RESTRICT,

  -- A flight must arrive after it departs
  CONSTRAINT chk_flight_times CHECK (arrival_time > departure_time),
  -- A flight can't start and end at the same airport
  CONSTRAINT chk_diff_airports CHECK (origin_code != destination_code),

  INDEX idx_flight_departure (departure_time)

) ENGINE=InnoDB;


-- Cabin classes: which seat rows belong to each cabin and its extra price.
-- Rows are inclusive; economy runs to the last row of the aircraft.
CREATE TABLE IF NOT EXISTS Cabin_Class(

  code VARCHAR(10) PRIMARY KEY,
  name VARCHAR(30) NOT NULL,
  first_row SMALLINT UNSIGNED NOT NULL,
  last_row SMALLINT UNSIGNED NOT NULL,
  surcharge DECIMAL(10,2) NOT NULL,
  boarding_group TINYINT UNSIGNED NOT NULL,

  CONSTRAINT chk_cabin_rows CHECK (first_row >= 1 AND last_row >= first_row),
  CONSTRAINT chk_cabin_surcharge CHECK (surcharge >= 0),
  UNIQUE KEY uq_cabin_first_row (first_row)

) ENGINE=InnoDB;


-- One seat booked by one passenger on one flight.
-- This table links User and Flight (a many-to-many relationship).
CREATE TABLE IF NOT EXISTS Booking(

  id INT AUTO_INCREMENT PRIMARY KEY,
  flight_id INT NOT NULL,
  passenger_id INT NOT NULL,
  seat_no VARCHAR(5) NOT NULL,
  status ENUM('CONFIRMED','CANCELLED') DEFAULT 'CONFIRMED',
  booking_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  -- Same as seat_no while the booking is confirmed, NULL once cancelled.
  -- The unique index below uses it so a seat can be confirmed only once
  -- per flight, while a cancelled seat can be booked again.
  active_seat VARCHAR(5) GENERATED ALWAYS AS (IF(status = 'CONFIRMED', seat_no, NULL)) STORED,

  -- The price charged for this seat when it was booked. Flight fares can
  -- change later, but a sold ticket keeps its price.
  cabin_code VARCHAR(10) NULL,
  fare DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  cabin_surcharge DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  service_fee DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  baggage_kg DECIMAL(5,2) NOT NULL DEFAULT 20.00,
  baggage_fee DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total_price DECIMAL(10,2) GENERATED ALWAYS AS (fare + cabin_surcharge + service_fee + baggage_fee) STORED,

  -- RESTRICT: a flight or user with bookings can't be deleted, so booking history is kept
  FOREIGN KEY (flight_id) REFERENCES Flight(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY (passenger_id) REFERENCES User(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_booking_cabin FOREIGN KEY (cabin_code) REFERENCES Cabin_Class(code) ON DELETE RESTRICT ON UPDATE CASCADE,

  CONSTRAINT chk_booking_charges CHECK (fare >= 0 AND cabin_surcharge >= 0 AND service_fee >= 0 AND baggage_fee >= 0),
  CONSTRAINT chk_booking_baggage CHECK (baggage_kg BETWEEN 0 AND 50),

  UNIQUE INDEX uq_booking_active_seat (flight_id, active_seat)

) ENGINE=InnoDB;


-- History of booking status changes, written by the trg_AfterBookingUpdate trigger
CREATE TABLE IF NOT EXISTS Booking_Audit_Log(

  id INT AUTO_INCREMENT PRIMARY KEY,
  booking_id INT NOT NULL,
  old_status ENUM('CONFIRMED','CANCELLED') NOT NULL,
  new_status ENUM('CONFIRMED','CANCELLED') NOT NULL,
  changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (booking_id) REFERENCES Booking(id) ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_audit_changed_at (changed_at)

) ENGINE=InnoDB;


-- Refund rules: how much of the ticket price is refunded, depending on
-- how many hours before departure the seat is cancelled
CREATE TABLE IF NOT EXISTS Refund_Policy(

  id INT AUTO_INCREMENT PRIMARY KEY,
  min_hours_before INT UNSIGNED NOT NULL,
  refund_percent DECIMAL(5,2) NOT NULL,
  label VARCHAR(60) NOT NULL,

  UNIQUE KEY uq_refund_min_hours (min_hours_before),
  CONSTRAINT chk_refund_percent CHECK (refund_percent BETWEEN 0 AND 100)

) ENGINE=InnoDB;


-- Wallet history: refunds add money (+), payments take it out (-)
CREATE TABLE IF NOT EXISTS Wallet_Transaction(

  id INT AUTO_INCREMENT PRIMARY KEY,
  passenger_id INT NOT NULL,
  booking_id INT NULL,
  type ENUM('REFUND','PAYMENT') NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  description VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (passenger_id) REFERENCES User(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY (booking_id) REFERENCES Booking(id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT chk_wallet_tx_sign CHECK (
    (type = 'REFUND' AND amount > 0) OR (type = 'PAYMENT' AND amount < 0)
  ),
  INDEX idx_wallet_tx_passenger (passenger_id, created_at)

) ENGINE=InnoDB;
