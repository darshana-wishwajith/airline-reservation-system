-- =====================================================================
-- 02_seed.sql
-- Reference data: airports, aircraft, cabin classes and the refund policy.
-- INSERT IGNORE skips rows that are already there, so running this
-- script again does not create duplicates.
-- =====================================================================
USE ars_db;

-- Airports
INSERT IGNORE INTO Airport (code, name, city) VALUES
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

-- Aircraft (04_flight_schedule.sql uses these ids)
INSERT IGNORE INTO Aircraft (id, model, capacity) VALUES
(1, 'Boeing 777-300ER', 300),
(2, 'Airbus A320neo', 150),
(3, 'Boeing 737 MAX 8', 180),
(4, 'Airbus A350-900', 315),
(5, 'Airbus A380-800', 500),
(6, 'Boeing 787-9 Dreamliner', 290),
(7, 'Embraer E190', 114);

-- Cabin classes: rows 1-2 First, 3-7 Business, 8 onwards Economy
INSERT IGNORE INTO Cabin_Class (code, name, first_row, last_row, surcharge, boarding_group) VALUES
('FIRST',    'First Class',    1, 2,   350.00, 1),
('BUSINESS', 'Business Class', 3, 7,   150.00, 2),
('ECONOMY',  'Economy Class',  8, 999, 0.00,   3);

-- Refund policy: the row with the largest min_hours_before that the
-- time left before departure still meets decides the refund
INSERT IGNORE INTO Refund_Policy (min_hours_before, refund_percent, label) VALUES
(168, 100.00, '7 days or more before departure'),
(24,   75.00, '1 to 7 days before departure'),
(0,    50.00, 'Less than 24 hours before departure');
