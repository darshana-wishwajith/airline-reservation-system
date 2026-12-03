-- =====================================================================
-- 04 - Authentication migration (idempotent: safe to run on every deploy)
-- Adds Google sign-in, email verification, hashed one-time codes and
-- token revocation to the Passenger table without touching existing data.
-- =====================================================================
USE ars_db;

DROP PROCEDURE IF EXISTS ars_add_column;
DROP PROCEDURE IF EXISTS ars_drop_column;
DROP PROCEDURE IF EXISTS ars_add_unique_index;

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

-- Drop a column only if it exists
CREATE PROCEDURE ars_drop_column(IN tbl VARCHAR(64), IN col VARCHAR(64))
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = DATABASE() AND table_name = tbl AND column_name = col
    ) THEN
        SET @ddl := CONCAT('ALTER TABLE `', tbl, '` DROP COLUMN `', col, '`');
        PREPARE stmt FROM @ddl;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END //

-- Create a UNIQUE index only if it does not exist yet
CREATE PROCEDURE ars_add_unique_index(IN tbl VARCHAR(64), IN idx VARCHAR(64), IN col VARCHAR(64))
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.statistics
        WHERE table_schema = DATABASE() AND table_name = tbl AND index_name = idx
    ) THEN
        SET @ddl := CONCAT('CREATE UNIQUE INDEX `', idx, '` ON `', tbl, '` (`', col, '`)');
        PREPARE stmt FROM @ddl;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END //

DELIMITER ;

-- Google-only accounts have no password, passport or mobile until the
-- passenger completes their profile. UNIQUE still applies to non-NULL values.
ALTER TABLE Passenger MODIFY password_hash VARCHAR(255) NULL DEFAULT NULL;
ALTER TABLE Passenger MODIFY passport VARCHAR(20) NULL;
ALTER TABLE Passenger MODIFY mobile VARCHAR(15) NULL;
UPDATE Passenger SET password_hash = NULL WHERE password_hash = '';

-- Google account link (the stable "sub" id from Google's ID token)
CALL ars_add_column('Passenger', 'google_sub', 'VARCHAR(255) NULL DEFAULT NULL');
CALL ars_add_unique_index('Passenger', 'uq_passenger_google_sub', 'google_sub');

-- Email verification. Accounts that existed before this migration are
-- treated as verified (DEFAULT 1 when the column is first added);
-- new signups start unverified (DEFAULT 0 afterwards).
CALL ars_add_column('Passenger', 'email_verified', 'TINYINT(1) NOT NULL DEFAULT 1');
ALTER TABLE Passenger ALTER COLUMN email_verified SET DEFAULT 0;

-- Bumped on password change/reset: every older login token stops working
CALL ars_add_column('Passenger', 'token_version', 'INT NOT NULL DEFAULT 0');

-- One-time codes (email verification / password reset) are stored hashed,
-- with a purpose, an expiry and a failed-attempt counter
CALL ars_add_column('Passenger', 'otp_hash', 'VARCHAR(64) NULL DEFAULT NULL');
CALL ars_add_column('Passenger', 'otp_purpose', 'VARCHAR(16) NULL DEFAULT NULL');
CALL ars_add_column('Passenger', 'otp_expiry', 'DATETIME NULL DEFAULT NULL');
CALL ars_add_column('Passenger', 'otp_attempts', 'INT NOT NULL DEFAULT 0');

-- The old plain-text reset code is no longer used
CALL ars_drop_column('Passenger', 'password_reset_otp');

DROP PROCEDURE IF EXISTS ars_add_column;
DROP PROCEDURE IF EXISTS ars_drop_column;
DROP PROCEDURE IF EXISTS ars_add_unique_index;
