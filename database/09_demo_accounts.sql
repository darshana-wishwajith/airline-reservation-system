-- =====================================================================
-- 09 - Demo accounts for a fresh LOCAL install (idempotent)
--      passenger@example.com  (role PASSENGER)
--      admin@example.com      (role ADMIN)
-- Passwords are published in resources.txt. Loaded on new local databases
-- (docker-compose initdb), after a local reset, and on the live database
-- only through the manual "Reset live data" workflow (never by the normal
-- deploy). Each account is added only if its email is missing.
-- =====================================================================
USE ars_db;

-- Demo accounts (passwords are Werkzeug scrypt hashes)
INSERT INTO User (email, passport, first_name, last_name, mobile, password_hash, email_verified, role)
SELECT 'passenger@example.com', 'N4827153', 'Kasun', 'Perera', '+94771234567',
       'scrypt:32768:8:1$ti4YrRncXabqm0WE$ffb0aebccf7a0853209724e56ca1f0835fe1902cfb0dc617bf3a0f625689537f2501abf0dd8da5aab373dab28f56fb68a50a54c8f5adf7f5a36ba9d47b556f69', 1, 'PASSENGER'
WHERE NOT EXISTS (SELECT 1 FROM User WHERE email = 'passenger@example.com');

INSERT INTO User (email, passport, first_name, last_name, mobile, password_hash, email_verified, role)
SELECT 'admin@example.com', NULL, 'SkyTrust', 'Admin', NULL,
       'scrypt:32768:8:1$EguzyGi6l1nEKjeP$358ef590e08c5882ec3f601844a104338a14bef152c6a29167606bc198d392a6c3303a615b3001d37eab159ac136eb5b6a15b548fa6c78d564546ca3d6d7093f', 1, 'ADMIN'
WHERE NOT EXISTS (SELECT 1 FROM User WHERE email = 'admin@example.com');
