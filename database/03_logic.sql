USE ars_db;

-- IDEMPOTENT SETUP
DROP VIEW IF EXISTS vw_FlightAvailability;
DROP VIEW IF EXISTS vw_PublicFlightSchedule;
DROP VIEW IF EXISTS vw_RouteRanking;
DROP TRIGGER IF EXISTS trg_AfterBookingInsert;
DROP PROCEDURE IF EXISTS CancelBooking;
DROP FUNCTION IF EXISTS CalculateBaggageFee;

-- View 01 - Real-time Seat Availability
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

-- View 02 - Public Flight Schedule (security view for guests / the public search)
-- Only upcoming flights, and no internal inventory columns (aircraft id, booked_seats)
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

-- View 03 - Route popularity ranking (admin analytics)
-- LEFT JOIN keeps routes with zero bookings; RANK() is a window function over the grouped rows
CREATE VIEW vw_RouteRanking AS
SELECT
    f.origin_code,
    a_origin.city AS origin_city,
    f.destination_code,
    a_dest.city AS destination_city,
    COUNT(DISTINCT f.id) AS flight_count,
    COUNT(b.id) AS seats_booked,
    COALESCE(SUM(CASE WHEN b.id IS NOT NULL THEN f.base_fare END), 0) AS revenue,
    RANK() OVER (ORDER BY COUNT(b.id) DESC) AS route_rank
FROM Flight f
JOIN Airport a_origin ON f.origin_code = a_origin.code
JOIN Airport a_dest ON f.destination_code = a_dest.code
LEFT JOIN Booking b ON b.flight_id = f.id AND b.status = 'CONFIRMED'
GROUP BY f.origin_code, a_origin.city, f.destination_code, a_dest.city;

DELIMITER //

-- Trigger 01 - Auto-increment the booked seat count on Flight table when add new entry to Booking table.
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

-- Stored Procedure 01 : Cancel Booking
CREATE PROCEDURE CancelBooking(IN p_booking_id INT)
BEGIN
    DECLARE v_flight_id INT;
    DECLARE v_current_status VARCHAR(20);

    -- Extract current booking details
    SELECT flight_id, status INTO v_flight_id, v_current_status FROM Booking WHERE id = p_booking_id;

    -- proceed if the ticket isn't cancelled
    IF v_current_status = 'CONFIRMED' THEN 
        -- Update status to cancelled
        UPDATE Booking SET status = 'CANCELLED' WHERE id = p_booking_id;

        -- Safely release the seat back
        UPDATE Flight SET booked_seats = booked_seats - 1 WHERE id = v_flight_id;

    END IF;
END //

-- Function 01 - Calculate the baggage fee
CREATE FUNCTION CalculateBaggageFee(weight_kg DECIMAL (5,2))
RETURNS DECIMAL (10,2)
DETERMINISTIC
BEGIN
    DECLARE fee DECIMAL (10,2);
    IF weight_kg <= 20.00 THEN
        SET fee = 0.00;
    ELSE
        SET fee = (weight_kg - 20.00) * 15.00;
    END IF;
    RETURN fee;
END //

DELIMITER ;

-- Indexing
SET @exist := (SELECT COUNT(*) FROM information_schema.statistics WHERE table_name = 'Flight' AND index_name = 'idx_flight_departure' AND table_schema = DATABASE());

SET @sqlstmt := IF(@exist > 0, 'DROP INDEX idx_flight_departure ON Flight', 'SELECT ''Index does not exists''');
PREPARE stmt FROM @sqlstmt;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

CREATE INDEX idx_flight_departure ON Flight(departure_time);

SET @exist := (SELECT COUNT(*) FROM information_schema.statistics WHERE table_name = 'Passenger' AND index_name = 'idx_passenger_email' AND table_schema = DATABASE());

SET @sqlstmt := IF(@exist > 0, 'DROP INDEX idx_passenger_email ON Passenger', 'SELECT ''Index does not exists''');
PREPARE stmt FROM @sqlstmt;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

CREATE INDEX idx_passenger_email ON Passenger(email);