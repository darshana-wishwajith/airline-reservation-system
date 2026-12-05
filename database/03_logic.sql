-- =====================================================================
-- 03_logic.sql
-- Views, functions, stored procedures and triggers.
-- Each object is dropped first and then created again, so this script
-- can be run again to update them. No table data is changed.
-- =====================================================================
USE ars_db;

DROP VIEW IF EXISTS vw_PublicFlightSchedule;
DROP VIEW IF EXISTS vw_FlightAvailability;
DROP VIEW IF EXISTS vw_RouteRanking;
DROP FUNCTION IF EXISTS CalculateBaggageFee;
DROP FUNCTION IF EXISTS SeatCabinCode;
DROP FUNCTION IF EXISTS RefundPercent;
DROP PROCEDURE IF EXISTS CancelBookingWithRefund;
DROP PROCEDURE IF EXISTS CancelBooking;
DROP TRIGGER IF EXISTS trg_AfterBookingInsert;
DROP TRIGGER IF EXISTS trg_AfterBookingUpdate;
DROP TRIGGER IF EXISTS trg_AfterWalletTransactionInsert;


-- ---------------------------------------------------------------------
-- Views
-- ---------------------------------------------------------------------

-- Every flight with its airports, aircraft and remaining seats
CREATE VIEW vw_FlightAvailability AS
SELECT
    f.id AS flight_id,
    f.origin_code,
    a_origin.name AS origin_airport,
    a_origin.city AS origin_city,
    f.destination_code,
    a_dest.name AS destination_airport,
    a_dest.city AS destination_city,
    f.departure_time,
    f.arrival_time,
    f.base_fare,
    ac.model AS aircraft_model,
    ac.capacity AS total_seats,
    f.booked_seats,
    (ac.capacity - f.booked_seats) AS remaining_seats
FROM Flight f
JOIN Aircraft ac ON f.aircraft_id = ac.id
JOIN Airport a_origin ON f.origin_code = a_origin.code
JOIN Airport a_dest ON f.destination_code = a_dest.code;

-- Public flight list for guests and the search page: only upcoming
-- flights, without internal columns such as aircraft_id and booked_seats
CREATE VIEW vw_PublicFlightSchedule AS
SELECT
    flight_id,
    origin_code,
    origin_airport,
    origin_city,
    destination_code,
    destination_airport,
    destination_city,
    departure_time,
    arrival_time,
    base_fare,
    aircraft_model,
    total_seats,
    remaining_seats
FROM vw_FlightAvailability
WHERE departure_time > NOW();

-- Routes ranked by confirmed seats sold, with the money charged.
-- LEFT JOIN keeps routes that have no bookings yet.
CREATE VIEW vw_RouteRanking AS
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


DELIMITER //

-- ---------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------

-- Baggage fee: the first 20 kg are free, then $15 for each extra kg
CREATE FUNCTION CalculateBaggageFee(weight_kg DECIMAL(5,2))
RETURNS DECIMAL(10,2)
DETERMINISTIC
BEGIN
    DECLARE fee DECIMAL(10,2);
    IF weight_kg <= 20.00 THEN
        SET fee = 0.00;
    ELSE
        SET fee = (weight_kg - 20.00) * 15.00;
    END IF;
    RETURN fee;
END //

-- Cabin class of a seat, from its row number. Example: '12A' -> 'ECONOMY'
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

-- Percent of the ticket refunded if the seat is cancelled now.
-- Returns 0 once the flight has departed.
CREATE FUNCTION RefundPercent(p_departure DATETIME)
RETURNS DECIMAL(5,2)
READS SQL DATA
BEGIN
    DECLARE v_hours INT;
    DECLARE v_percent DECIMAL(5,2) DEFAULT 0.00;
    SET v_hours = TIMESTAMPDIFF(HOUR, NOW(), p_departure);
    IF v_hours < 0 THEN
        RETURN 0.00;
    END IF;
    SELECT refund_percent INTO v_percent
    FROM Refund_Policy
    WHERE min_hours_before <= v_hours
    ORDER BY min_hours_before DESC
    LIMIT 1;
    RETURN v_percent;
END //


-- ---------------------------------------------------------------------
-- Stored procedures
-- ---------------------------------------------------------------------

-- Cancel one booking and give its seat back to the flight
CREATE PROCEDURE CancelBooking(IN p_booking_id INT)
BEGIN
    DECLARE v_flight_id INT;
    DECLARE v_current_status VARCHAR(20);

    SELECT flight_id, status INTO v_flight_id, v_current_status
    FROM Booking WHERE id = p_booking_id;

    -- Only a confirmed booking can be cancelled
    IF v_current_status = 'CONFIRMED' THEN
        UPDATE Booking SET status = 'CANCELLED' WHERE id = p_booking_id;
        UPDATE Flight SET booked_seats = booked_seats - 1 WHERE id = v_flight_id;
    END IF;
END //

-- Cancel one booking and put the refund in the passenger's wallet.
-- p_by_airline = TRUE (cancelled by an administrator) always refunds 100%.
-- The refunded amount is returned in p_refund.
CREATE PROCEDURE CancelBookingWithRefund(
    IN p_booking_id INT,
    IN p_by_airline BOOLEAN,
    OUT p_refund DECIMAL(10,2)
)
BEGIN
    DECLARE v_status VARCHAR(20);
    DECLARE v_passenger INT;
    DECLARE v_total DECIMAL(10,2);
    DECLARE v_departure DATETIME;
    DECLARE v_seat VARCHAR(5);
    DECLARE v_flight INT;
    DECLARE v_percent DECIMAL(5,2);

    SET p_refund = 0.00;

    SELECT b.status, b.passenger_id, b.total_price, f.departure_time, b.seat_no, b.flight_id
    INTO v_status, v_passenger, v_total, v_departure, v_seat, v_flight
    FROM Booking b JOIN Flight f ON f.id = b.flight_id
    WHERE b.id = p_booking_id
    FOR UPDATE;

    IF v_status = 'CONFIRMED' THEN
        -- Frees the seat; the trg_AfterBookingUpdate trigger writes the audit row
        CALL CancelBooking(p_booking_id);

        SET v_percent = IF(p_by_airline, 100.00, RefundPercent(v_departure));
        SET p_refund = ROUND(v_total * v_percent / 100, 2);

        IF p_refund > 0 THEN
            INSERT INTO Wallet_Transaction (passenger_id, booking_id, type, amount, description)
            VALUES (
                v_passenger, p_booking_id, 'REFUND', p_refund,
                CONCAT('Refund (', TRIM(TRAILING '.' FROM TRIM(TRAILING '0' FROM v_percent)), '%) for seat ', v_seat,
                       ' on ST-', v_flight, IF(p_by_airline, ', cancelled by SkyTrust', ''))
            );
        END IF;
    END IF;
END //


-- ---------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------

-- A new confirmed booking takes one seat on the flight
CREATE TRIGGER trg_AfterBookingInsert
AFTER INSERT ON Booking
FOR EACH ROW
BEGIN
    IF NEW.status = 'CONFIRMED' THEN
        UPDATE Flight
        SET booked_seats = booked_seats + 1
        WHERE id = NEW.flight_id;
    END IF;
END //

-- Record every booking status change (for example CONFIRMED -> CANCELLED)
CREATE TRIGGER trg_AfterBookingUpdate
AFTER UPDATE ON Booking
FOR EACH ROW
BEGIN
    IF NEW.status <> OLD.status THEN
        INSERT INTO Booking_Audit_Log (booking_id, old_status, new_status)
        VALUES (NEW.id, OLD.status, NEW.status);
    END IF;
END //

-- Every wallet transaction changes the user's balance. If a payment would
-- make the balance negative, chk_wallet_non_negative fails and the whole
-- booking is rolled back.
CREATE TRIGGER trg_AfterWalletTransactionInsert
AFTER INSERT ON Wallet_Transaction
FOR EACH ROW
BEGIN
    UPDATE User
    SET wallet_balance = wallet_balance + NEW.amount
    WHERE id = NEW.passenger_id;
END //

DELIMITER ;
