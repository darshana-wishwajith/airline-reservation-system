-- =====================================================================
-- 05 - Integrity, audit log and admin role (idempotent: safe to run on every deploy)
--  * One CONFIRMED booking per seat per flight, enforced by a UNIQUE index
--  * Booking_Audit_Log + AFTER UPDATE trigger recording every status change
--  * Passenger.role to separate passengers from administrators
-- =====================================================================
USE ars_db;

DROP PROCEDURE IF EXISTS ars_add_column;
DROP PROCEDURE IF EXISTS ars_add_index;

DELIMITER //

-- Add a column only if it does not exist yet
CREATE PROCEDURE ars_add_column(IN tbl VARCHAR(64), IN col VARCHAR(64), IN col_def TEXT)
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = DATABASE() AND table_name = tbl AND column_name = col
    ) THEN
        SET @ddl := CONCAT('ALTER TABLE `', tbl, '` ADD COLUMN `', col, '` ', col_def);
        PREPARE stmt FROM @ddl;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END //

-- Create an index (any column list, optionally UNIQUE) only if it does not exist yet
CREATE PROCEDURE ars_add_index(IN tbl VARCHAR(64), IN idx VARCHAR(64), IN index_def TEXT)
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.statistics
        WHERE table_schema = DATABASE() AND table_name = tbl AND index_name = idx
    ) THEN
        SET @ddl := CONCAT('ALTER TABLE `', tbl, '` ADD ', index_def);
        PREPARE stmt FROM @ddl;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END //

DELIMITER ;

-- ---------------------------------------------------------------------
-- 1. Seat integrity: a seat can be CONFIRMED only once per flight.
-- active_seat holds seat_no while the booking is CONFIRMED and NULL once
-- it is CANCELLED. UNIQUE ignores NULLs, so a cancelled seat can be booked
-- again, but two confirmed bookings of the same seat are rejected by InnoDB.
-- ---------------------------------------------------------------------
CALL ars_add_column('Booking', 'active_seat',
    'VARCHAR(5) GENERATED ALWAYS AS (IF(status = ''CONFIRMED'', seat_no, NULL)) STORED');
CALL ars_add_index('Booking', 'uq_booking_active_seat',
    'UNIQUE INDEX `uq_booking_active_seat` (`flight_id`, `active_seat`)');

-- ---------------------------------------------------------------------
-- 2. Audit log: every booking status change is recorded by a trigger
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS Booking_Audit_Log(

  id INT AUTO_INCREMENT PRIMARY KEY,
  booking_id INT NOT NULL,
  old_status ENUM('CONFIRMED','CANCELLED') NOT NULL,
  new_status ENUM('CONFIRMED','CANCELLED') NOT NULL,
  changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (booking_id) REFERENCES Booking(id) ON DELETE CASCADE ON UPDATE CASCADE

) ENGINE=InnoDB;

CALL ars_add_index('Booking_Audit_Log', 'idx_audit_changed_at',
    'INDEX `idx_audit_changed_at` (`changed_at`)');

DROP TRIGGER IF EXISTS trg_AfterBookingUpdate;

DELIMITER //

-- Trigger 02 - write an audit row whenever a booking's status changes
-- (e.g. CONFIRMED -> CANCELLED inside the CancelBooking procedure)
CREATE TRIGGER trg_AfterBookingUpdate
AFTER UPDATE ON Booking
FOR EACH ROW
BEGIN
    IF NEW.status <> OLD.status THEN
        INSERT INTO Booking_Audit_Log (booking_id, old_status, new_status)
        VALUES (NEW.id, OLD.status, NEW.status);
    END IF;
END //

DELIMITER ;

-- ---------------------------------------------------------------------
-- 3. Access levels (FR-1.3). Promote an account with:
--    UPDATE Passenger SET role = 'ADMIN' WHERE email = 'you@example.com';
-- ---------------------------------------------------------------------
CALL ars_add_column('Passenger', 'role',
    'ENUM(''PASSENGER'',''ADMIN'') NOT NULL DEFAULT ''PASSENGER''');

DROP PROCEDURE IF EXISTS ars_add_column;
DROP PROCEDURE IF EXISTS ars_add_index;
