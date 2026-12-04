-- =====================================================================
-- 02 - Reference data (loaded only into an empty database)
-- Airports and the aircraft fleet. Demo accounts and the flight schedule
-- are in 08_flight_schedule.sql and 09_demo_accounts.sql; the cabin classes are in 06 and the refund
-- policy in 07.
-- =====================================================================
USE ars_db;

-- AIRPORTS
INSERT INTO Airport (code, name, city) VALUES
('CMB', 'Bandaranaike International Airport', 'Colombo'),
('DXB', 'Dubai International Airport', 'Dubai'),
('LHR', 'Heathrow Airport', 'London'),
('JFK', 'John F. Kennedy International Airport', 'New York'),
('SIN', 'Changi Airport', 'Singapore'),
('LAX', 'Los Angeles International Airport', 'Los Angeles'),
('HND', 'Haneda Airport', 'Tokyo'),
('SYD', 'Sydney Kingsford Smith Airport', 'Sydney'),
('FRA', 'Frankfurt Airport', 'Frankfurt'),
('YYZ', 'Toronto Pearson International Airport', 'Toronto');

-- AIRCRAFT (id 1-7, in this order)
INSERT INTO Aircraft (model, capacity) VALUES
('Boeing 777-300ER', 300),
('Airbus A320neo', 150),
('Boeing 737 MAX 8', 180),
('Airbus A350-900', 315),
('Airbus A380-800', 500),
('Boeing 787-9 Dreamliner', 290),
('Embraer E190', 114);
