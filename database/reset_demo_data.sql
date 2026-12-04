-- =====================================================================
-- reset_demo_data.sql - MANUAL USE ONLY. Never part of a normal deploy.
-- Deletes every booking, audit row, wallet transaction and flight, and
-- every PASSENGER account. Administrator accounts are kept (wallet set to
-- 0), so the admin console stays reachable. Airports, aircraft, cabin
-- classes and the refund policy are kept.
-- Afterwards run 08_flight_schedule.sql (and, locally only,
-- 09_demo_accounts.sql):
--
--   mysql ... ars_db < database/reset_demo_data.sql
--   mysql ... ars_db < database/08_flight_schedule.sql
--   mysql ... ars_db < database/09_demo_accounts.sql     (local only)
-- =====================================================================
USE ars_db;

START TRANSACTION;
DELETE FROM Wallet_Transaction;
DELETE FROM Booking_Audit_Log;
DELETE FROM Booking;
DELETE FROM Flight;
DELETE FROM User WHERE role <> 'ADMIN';
UPDATE User SET wallet_balance = 0;
COMMIT;

ALTER TABLE Wallet_Transaction AUTO_INCREMENT = 1;
ALTER TABLE Booking_Audit_Log AUTO_INCREMENT = 1;
ALTER TABLE Booking AUTO_INCREMENT = 1;
ALTER TABLE Flight AUTO_INCREMENT = 1;
ALTER TABLE User AUTO_INCREMENT = 1;
