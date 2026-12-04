CREATE DATABASE IF NOT EXISTS ars_db;
USE ars_db;

-- IDEMPOTENT SETUP
-- This script runs on every deploy (CI/CD), so it must NEVER drop tables:
-- that would delete all production users and bookings.
-- CREATE TABLE IF NOT EXISTS leaves existing tables and data untouched.
-- To change an existing table, add an ALTER TABLE migration instead.

-- Airport Table (Parent Table)
CREATE TABLE IF NOT EXISTS Airport(

  code VARCHAR(3) PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  city VARCHAR(50) NOT NULL

) ENGINE=InnoDB;

-- Aircraft Table (Parent Table)
CREATE TABLE IF NOT EXISTS Aircraft(

  id INT AUTO_INCREMENT PRIMARY KEY,
  model VARCHAR(50) NOT NULL,
  capacity INT NOT NULL CHECK (capacity > 0)

) ENGINE=InnoDb;

-- User Table (Parent Table): passengers and administrators (role column, added in 05)
CREATE TABLE IF NOT EXISTS User(

  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(100) NOT NULL UNIQUE,
  passport VARCHAR(20) NOT NULL UNIQUE,
  first_name VARCHAR(50) NOT NULL,
  last_name VARCHAR(50) NOT NULL,
  mobile VARCHAR(15) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL DEFAULT '',
  password_reset_otp VARCHAR(6) DEFAULT NULL,
  otp_expiry DATETIME DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

) ENGINE=InnoDB;

-- Flight Table (Child Table) [aircraft schedule]
CREATE TABLE IF NOT EXISTS Flight(

  id INT AUTO_INCREMENT PRIMARY KEY,
  aircraft_id INT NOT NULL,
  origin_code VARCHAR(3) NOT NULL,
  destination_code VARCHAR(3) NOT NULL,
  departure_time DATETIME NOT NULL,
  arrival_time DATETIME NOT NULL,
  base_fare DECIMAL(10,2) NOT NULL CHECK (base_fare > 0),
  booked_seats INT DEFAULT 0 CHECK (booked_seats >= 0),

  -- Foreign Keys
  FOREIGN KEY (aircraft_id) REFERENCES Aircraft(id) ON DELETE RESTRICT ON UPDATE CASCADE,

  FOREIGN KEY (origin_code) REFERENCES Airport(code) ON DELETE RESTRICT ON UPDATE RESTRICT,

  FOREIGN KEY (destination_code) REFERENCES Airport(code) ON DELETE RESTRICT ON UPDATE RESTRICT,

  -- Data Integrity Constraints
  -- arrival time should be greater than departure time
  CONSTRAINT chk_flight_times CHECK (arrival_time > departure_time),

  -- origin airport not be the destination airport
  CONSTRAINT chk_diff_airports CHECK (origin_code != destination_code)

) ENGINE=InnoDB;

-- Bookings Table
CREATE TABLE IF NOT EXISTS Booking(

  id INT AUTO_INCREMENT PRIMARY KEY,
  flight_id INT NOT NULL,
  passenger_id INT NOT NULL,
  seat_no VARCHAR(5) NOT NULL,
  status ENUM('CONFIRMED','CANCELLED') DEFAULT 'CONFIRMED',
  booking_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  -- Foreign Keys
  FOREIGN KEY (flight_id) REFERENCES Flight(id) ON DELETE RESTRICT ON UPDATE CASCADE,

  FOREIGN KEY (passenger_id) REFERENCES User(id) ON DELETE RESTRICT ON UPDATE CASCADE

  -- ####################################################################################################
  -- Removed this constraints. Because muliple seat booking mechanism isn't working with this constraints
  -- ####################################################################################################

  -- Constraints
  -- Same passenger can't book same flight twice
  -- UNIQUE (flight_id, passenger_id),

  -- two passengers can't book the same seat on same flight
  -- UNIQUE (flight_id, seat_no)

) ENGINE=InnoDB;

