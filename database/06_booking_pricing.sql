-- =====================================================================
-- 06 - Booking pricing (idempotent: safe to run on every deploy)
--  * Cabin_Class: cabin rows and their upgrade price, in one place
--  * SeatCabinCode(): which cabin a seat label belongs to
--  * Booking keeps the price actually charged for each seat (fare,
--    cabin upgrade, service fee, baggage) and a generated total_price
--
-- Why prices live on Booking: Flight.base_fare and Cabin_Class.surcharge
-- can change after a ticket is sold, but what the passenger paid must not.
-- These columns record a fact about the sale, so they depend only on the
-- booking's key (3NF holds). total_price is a STORED generated column, so
-- it can never disagree with its parts.
-- =====================================================================
USE ars_db;

DROP PROCEDURE IF EXISTS ars_add_column;
DROP PROCEDURE IF EXISTS ars_add_check;
DROP PROCEDURE IF EXISTS ars_add_fk;

DELIMITER //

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

CREATE PROCEDURE ars_add_check(IN tbl VARCHAR(64), IN chk VARCHAR(64), IN expr TEXT)
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_schema = DATABASE() AND table_name = tbl AND constraint_name = chk
    ) THEN
        SET @ddl := CONCAT('ALTER TABLE `', tbl, '` ADD CONSTRAINT `', chk, '` CHECK (', expr, ')');
        PREPARE stmt FROM @ddl;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END //

CREATE PROCEDURE ars_add_fk(IN tbl VARCHAR(64), IN fk VARCHAR(64), IN fk_def TEXT)
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_schema = DATABASE() AND table_name = tbl AND constraint_name = fk
    ) THEN
        SET @ddl := CONCAT('ALTER TABLE `', tbl, '` ADD CONSTRAINT `', fk, '` ', fk_def);
        PREPARE stmt FROM @ddl;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END //

DELIMITER ;

-- ---------------------------------------------------------------------
-- 1. Cabin classes. Rows are inclusive; economy runs to the last row.
-- ---------------------------------------------------------------------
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

-- Seed once; later price changes made in the table are kept on redeploy
INSERT IGNORE INTO Cabin_Class (code, name, first_row, last_row, surcharge, boarding_group) VALUES
  ('FIRST',    'First Class',    1, 2,   350.00, 1),
  ('BUSINESS', 'Business Class', 3, 7,   150.00, 2),
  ('ECONOMY',  'Economy Class',  8, 999, 0.00,   3);

-- ---------------------------------------------------------------------
-- 2. SeatCabinCode('12A') -> 'ECONOMY'
-- ---------------------------------------------------------------------
DROP FUNCTION IF EXISTS SeatCabinCode;

DELIMITER //

CREATE FUNCTION SeatCabinCode(seat VARCHAR(5))
RETURNS VARCHAR(10)
READS SQL DATA
BEGIN
    DECLARE seat_row INT;
    DECLARE cabin VARCHAR(10);
    SET seat_row = CAST(LEFT(seat, CHAR_LENGTH(seat) - 1) AS UNSIGNED);
    SELECT code INTO cabin
    FROM Cabin_Class
    WHERE seat_row BETWEEN first_row AND last_row
    LIMIT 1;
    RETURN cabin;
END //

DELIMITER ;

-- ---------------------------------------------------------------------
-- 3. Price charged per seat
-- ---------------------------------------------------------------------
CALL ars_add_column('Booking', 'cabin_code', 'VARCHAR(10) NULL');
CALL ars_add_column('Booking', 'fare', 'DECIMAL(10,2) NOT NULL DEFAULT 0.00');
CALL ars_add_column('Booking', 'cabin_surcharge', 'DECIMAL(10,2) NOT NULL DEFAULT 0.00');
CALL ars_add_column('Booking', 'service_fee', 'DECIMAL(10,2) NOT NULL DEFAULT 0.00');
CALL ars_add_column('Booking', 'baggage_kg', 'DECIMAL(5,2) NOT NULL DEFAULT 20.00');
CALL ars_add_column('Booking', 'baggage_fee', 'DECIMAL(10,2) NOT NULL DEFAULT 0.00');
CALL ars_add_column('Booking', 'total_price',
    'DECIMAL(10,2) GENERATED ALWAYS AS (fare + cabin_surcharge + service_fee + baggage_fee) STORED');

CALL ars_add_fk('Booking', 'fk_booking_cabin',
    'FOREIGN KEY (`cabin_code`) REFERENCES Cabin_Class(`code`) ON DELETE RESTRICT ON UPDATE CASCADE');
CALL ars_add_check('Booking', 'chk_booking_charges',
    'fare >= 0 AND cabin_surcharge >= 0 AND service_fee >= 0 AND baggage_fee >= 0');
CALL ars_add_check('Booking', 'chk_booking_baggage', 'baggage_kg BETWEEN 0 AND 50');

-- Bookings made before this migration: price them with the published
-- prices (flight fare, cabin upgrade, $35 fee, 20 kg free baggage).
UPDATE Booking b
JOIN Flight f ON f.id = b.flight_id
SET b.cabin_code = SeatCabinCode(b.seat_no),
    b.fare = f.base_fare,
    b.cabin_surcharge = (SELECT c.surcharge FROM Cabin_Class c WHERE c.code = SeatCabinCode(b.seat_no)),
    b.service_fee = 35.00
WHERE b.cabin_code IS NULL;

-- ---------------------------------------------------------------------
-- 4. Route ranking now counts the money actually charged
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_RouteRanking AS
SELECT
    f.origin_code,
    a_origin.city AS origin_city,
    f.destination_code,
    a_dest.city AS destination_city,
    COUNT(DISTINCT f.id) AS flight_count,
    COUNT(b.id) AS seats_booked,
    COALESCE(SUM(b.total_price), 0) AS revenue,
    RANK() OVER (ORDER BY COUNT(b.id) DESC) AS route_rank
FROM Flight f
JOIN Airport a_origin ON f.origin_code = a_origin.code
JOIN Airport a_dest ON f.destination_code = a_dest.code
LEFT JOIN Booking b ON b.flight_id = f.id AND b.status = 'CONFIRMED'
GROUP BY f.origin_code, a_origin.city, f.destination_code, a_dest.city;

DROP PROCEDURE IF EXISTS ars_add_column;
DROP PROCEDURE IF EXISTS ars_add_check;
DROP PROCEDURE IF EXISTS ars_add_fk;
