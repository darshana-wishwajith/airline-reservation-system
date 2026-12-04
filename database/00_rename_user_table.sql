-- =====================================================================
-- 00 - Rename Passenger to User (idempotent: safe to run on every deploy)
-- The table holds both passengers and administrators (User.role), so it
-- is called User. Runs BEFORE 01_schema.sql: on an existing database it
-- renames the table (foreign keys from Booking and Wallet_Transaction
-- follow it), so 01 doesn't create a second, empty User table.
-- On a new, empty database it does nothing and 01 creates User directly.
-- Routines that mention the table are recreated by 03-07 on each run.
-- =====================================================================
USE ars_db;

SET @has_passenger := (
    SELECT COUNT(*) FROM information_schema.tables
    WHERE table_schema = DATABASE() AND table_name = 'Passenger'
);
SET @has_user := (
    SELECT COUNT(*) FROM information_schema.tables
    WHERE table_schema = DATABASE() AND table_name = 'User'
);
SET @ddl := IF(@has_passenger = 1 AND @has_user = 0,
               'RENAME TABLE Passenger TO User',
               'DO 0');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
