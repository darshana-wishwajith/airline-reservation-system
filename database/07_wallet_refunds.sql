-- =====================================================================
-- 07 - Wallet and refunds (idempotent: safe to run on every deploy)
--  * Refund_Policy: how much of a ticket is refunded, by notice given
--  * Wallet_Transaction: ledger of every credit (refund) and debit (payment)
--  * Passenger.wallet_balance kept by a trigger on the ledger, never negative
--  * RefundPercent() + CancelBookingWithRefund(): cancel and credit the
--    wallet in the same transaction
-- =====================================================================
USE ars_db;

DROP PROCEDURE IF EXISTS ars_add_column;
DROP PROCEDURE IF EXISTS ars_add_check;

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

DELIMITER ;

-- ---------------------------------------------------------------------
-- 1. Refund policy: the row with the largest min_hours_before that the
--    remaining time still meets decides the refund.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS Refund_Policy(

  id INT AUTO_INCREMENT PRIMARY KEY,
  min_hours_before INT UNSIGNED NOT NULL,
  refund_percent DECIMAL(5,2) NOT NULL,
  label VARCHAR(60) NOT NULL,

  UNIQUE KEY uq_refund_min_hours (min_hours_before),
  CONSTRAINT chk_refund_percent CHECK (refund_percent BETWEEN 0 AND 100)

) ENGINE=InnoDB;

-- Seed once; later changes made in the table are kept on redeploy
INSERT IGNORE INTO Refund_Policy (min_hours_before, refund_percent, label) VALUES
  (168, 100.00, '7 days or more before departure'),
  (24,   75.00, '1 to 7 days before departure'),
  (0,    50.00, 'Less than 24 hours before departure');

-- ---------------------------------------------------------------------
-- 2. Wallet ledger + balance
-- ---------------------------------------------------------------------
CALL ars_add_column('Passenger', 'wallet_balance', 'DECIMAL(10,2) NOT NULL DEFAULT 0.00');
CALL ars_add_check('Passenger', 'chk_wallet_non_negative', 'wallet_balance >= 0');

CREATE TABLE IF NOT EXISTS Wallet_Transaction(

  id INT AUTO_INCREMENT PRIMARY KEY,
  passenger_id INT NOT NULL,
  booking_id INT NULL,
  type ENUM('REFUND','PAYMENT') NOT NULL,
  -- Signed: refunds add money (+), payments take it out (-)
  amount DECIMAL(10,2) NOT NULL,
  description VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (passenger_id) REFERENCES Passenger(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY (booking_id) REFERENCES Booking(id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT chk_wallet_tx_sign CHECK (
    (type = 'REFUND' AND amount > 0) OR (type = 'PAYMENT' AND amount < 0)
  ),
  INDEX idx_wallet_tx_passenger (passenger_id, created_at)

) ENGINE=InnoDB;

-- Trigger 03 - every ledger row moves the balance. If a payment would take
-- the balance below zero, chk_wallet_non_negative fails and the whole
-- booking transaction is rolled back.
DROP TRIGGER IF EXISTS trg_AfterWalletTransactionInsert;

DELIMITER //

CREATE TRIGGER trg_AfterWalletTransactionInsert
AFTER INSERT ON Wallet_Transaction
FOR EACH ROW
BEGIN
    UPDATE Passenger
    SET wallet_balance = wallet_balance + NEW.amount
    WHERE id = NEW.passenger_id;
END //

DELIMITER ;

-- ---------------------------------------------------------------------
-- 3. RefundPercent(departure) -> percent refunded if cancelled now
-- ---------------------------------------------------------------------
DROP FUNCTION IF EXISTS RefundPercent;

DELIMITER //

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

DELIMITER ;

-- ---------------------------------------------------------------------
-- 4. Cancel one seat and credit the refund to the passenger's wallet.
--    p_by_airline = TRUE (admin cancellation) always refunds 100%.
-- ---------------------------------------------------------------------
DROP PROCEDURE IF EXISTS CancelBookingWithRefund;

DELIMITER //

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
        -- Releases the seat; trg_AfterBookingUpdate writes the audit row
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

DELIMITER ;

DROP PROCEDURE IF EXISTS ars_add_column;
DROP PROCEDURE IF EXISTS ars_add_check;
