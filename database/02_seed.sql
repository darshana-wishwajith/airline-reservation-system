USE ars_db;

-- AIRPORT DATA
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

-- AIRCRAFT DATA (Expanded Fleet)
INSERT INTO Aircraft (model, capacity) VALUES
('Boeing 777-300ER', 300),       
('Airbus A320neo', 150),          
('Boeing 737 MAX 8', 180),        
('Airbus A350-900', 315),         
('Airbus A380-800', 500),         
('Boeing 787-9 Dreamliner', 290), 
('Embraer E190', 114);           

-- PASSENGER DATA
INSERT INTO Passenger (email, passport, first_name, last_name, mobile) VALUES
('john.doe@example.com', 'N1234567', 'John', 'Doe', '+94711234567'),
('jane.smith@example.com', 'N7654321', 'Jane', 'Smith', '+14155552671'),
('kamal.perera@example.com', 'N9998887', 'Kamal', 'Perera', '+94777654321'),
('alice.wang@example.com', 'N1112223', 'Alice', 'Wang', '+6598765432'),
('michael.chen@example.com', 'N2223334', 'Michael', 'Chen', '+14155558888'),
('sarah.jones@example.com', 'N3334445', 'Sarah', 'Jones', '+447911123456'),
('david.kumar@example.com', 'N4445556', 'David', 'Kumar', '+919876543210'),
('emma.wilson@example.com', 'N5556667', 'Emma', 'Wilson', '+61491570156'),
('oliver.brown@example.com', 'N6667778', 'Oliver', 'Brown', '+14165550198'),
('mia.tanaka@example.com', 'N7778889', 'Mia', 'Tanaka', '+819012345678'),
('lucas.silva@example.com', 'N8889990', 'Lucas', 'Silva', '+5511987654321'),
('chloe.martin@example.com', 'N9990001', 'Chloe', 'Martin', '+33612345678');

-- FLIGHT DATA (Complex Routing & Pricing)
INSERT INTO Flight (aircraft_id, origin_code, destination_code, departure_time, arrival_time, base_fare, booked_seats) VALUES
(1, 'CMB', 'DXB', '2027-09-10 08:00:00', '2027-09-10 11:30:00', 250.00, 2),  
(2, 'DXB', 'LHR', '2027-09-11 14:00:00', '2027-09-11 18:45:00', 450.00, 1), 
(4, 'LHR', 'JFK', '2027-09-15 09:00:00', '2027-09-15 12:00:00', 600.00, 2),
(3, 'CMB', 'SIN', '2027-09-20 23:30:00', '2027-09-21 06:00:00', 300.00, 1),
(5, 'LHR', 'LAX', '2027-10-01 10:00:00', '2027-10-01 13:30:00', 850.00, 3),
(6, 'HND', 'SYD', '2027-10-05 22:00:00', '2027-10-06 08:30:00', 720.00, 2),
(7, 'FRA', 'LHR', '2027-10-10 07:00:00', '2027-10-10 07:45:00', 150.00, 2),
(4, 'YYZ', 'JFK', '2027-10-12 15:00:00', '2027-10-12 16:45:00', 200.00, 2),
(1, 'SIN', 'HND', '2027-10-18 01:00:00', '2027-10-18 08:30:00', 550.00, 2),
(2, 'LAX', 'YYZ', '2027-11-01 09:15:00', '2027-11-01 17:00:00', 320.00, 0);

-- BOOKING DATA (High Concurrency Simulation)
INSERT INTO Booking (flight_id, passenger_id, seat_no, status) VALUES
-- Flight 1 (CMB -> DXB)
(1, 1, '12A', 'CONFIRMED'),
(1, 3, '12B', 'CONFIRMED'),
-- Flight 2 (DXB -> LHR)
(2, 2, '4C', 'CONFIRMED'),
-- Flight 3 (LHR -> JFK)
(3, 4, '1A', 'CONFIRMED'),
(3, 5, '1B', 'CONFIRMED'),
-- Flight 4 (CMB -> SIN)
(4, 7, '15F', 'CONFIRMED'),
-- Flight 5 (LHR -> LAX)
(5, 6, '22C', 'CONFIRMED'),
(5, 8, '22D', 'CONFIRMED'),
(5, 9, '3A', 'CONFIRMED'),
-- Flight 6 (HND -> SYD)
(6, 10, '10A', 'CONFIRMED'),
(6, 11, '10B', 'CONFIRMED'),
(6, 12, '11A', 'CANCELLED'),
-- Flight 7 (FRA -> LHR)
(7, 1, '5A', 'CONFIRMED'),
(7, 2, '5B', 'CONFIRMED'),
-- Flight 8 (YYZ -> JFK)
(8, 8, '7F', 'CONFIRMED'),
(8, 9, '8A', 'CONFIRMED'),
-- Flight 9 (SIN -> HND)
(9, 10, '2A', 'CONFIRMED'),
(9, 4, '2B', 'CONFIRMED');