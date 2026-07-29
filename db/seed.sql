USE `aktc_fleet_db`;

-- Seed Users
-- Passwords are all 'password123'
INSERT INTO `users` (`id`, `name`, `email`, `password_hash`, `role`) VALUES
(1, 'Mfon Udoh', 'admin@aktc.com', '$2b$10$litXLxmBibLyintQKkw3T.iZgti2LulupAg9fTyYIDsjAq0P2pWwS', 'management'),
(2, 'Bassey Albert', 'maintenance@aktc.com', '$2b$10$litXLxmBibLyintQKkw3T.iZgti2LulupAg9fTyYIDsjAq0P2pWwS', 'maintenance_officer'),
(3, 'Aniefiok Ekong', 'safety@aktc.com', '$2b$10$litXLxmBibLyintQKkw3T.iZgti2LulupAg9fTyYIDsjAq0P2pWwS', 'safety_officer'),
(4, 'Etim Okon', 'driver1@aktc.com', '$2b$10$litXLxmBibLyintQKkw3T.iZgti2LulupAg9fTyYIDsjAq0P2pWwS', 'driver'),
(5, 'Uyo Emmanuel', 'driver2@aktc.com', '$2b$10$litXLxmBibLyintQKkw3T.iZgti2LulupAg9fTyYIDsjAq0P2pWwS', 'driver'),
(6, 'Idongesit Sunday', 'driver3@aktc.com', '$2b$10$litXLxmBibLyintQKkw3T.iZgti2LulupAg9fTyYIDsjAq0P2pWwS', 'driver');

-- Seed Vehicles
INSERT INTO `vehicles` (`id`, `plate_number`, `model`, `year`, `assigned_route`) VALUES
(1, 'AKTC-01A', 'Toyota HiAce Bus', 2020, 'Uyo to Calabar'),
(2, 'AKTC-02B', 'Toyota HiAce Bus', 2021, 'Uyo to Port Harcourt'),
(3, 'AKTC-03C', 'Marcopolo Coach', 2018, 'Uyo to Lagos'),
(4, 'AKTC-04D', 'Toyota Sienna', 2019, 'Uyo to Eket'),
(5, 'AKTC-05E', 'Toyota HiAce Bus', 2022, 'Uyo to Abuja');

-- Seed Drivers
INSERT INTO `drivers` (`id`, `user_id`, `license_number`, `license_expiry`, `training_completed`, `compliance_expiry`, `assigned_vehicle_id`) VALUES
(1, 4, 'DL-12345-AK', '2027-12-31', 1, '2027-06-30', 1), -- Low risk, assigned vehicle 1
(2, 5, 'DL-67890-AK', '2026-08-01', 1, '2026-07-20', 2), -- Medium risk (expires soon), assigned vehicle 2
(3, 6, 'DL-55555-AK', '2026-06-01', 0, '2026-05-15', 3); -- High risk (already expired), assigned vehicle 3

-- Seed Maintenance Records
INSERT INTO `maintenance_records` (`id`, `vehicle_id`, `service_type`, `cost`, `serviced_at`, `next_due_at`) VALUES
(1, 1, 'Routine Engine Tuning', 45000.00, '2026-06-15', '2026-09-15'),
(2, 2, 'Brake Pad Replacement', 25000.00, '2026-01-10', '2026-07-05'), -- Overdue
(3, 3, 'Suspension Overhaul', 180000.00, '2026-05-01', '2026-11-01'),
(4, 4, 'Oil & Filter Change', 15000.00, '2026-06-01', '2026-07-12'), -- Upcoming alert
(5, 5, 'Transmission Fluid Check', 35000.00, '2025-10-01', '2026-04-01'); -- Overdue by far

-- Seed Maintenance Alerts
INSERT INTO `maintenance_alerts` (`id`, `vehicle_id`, `status`, `description`, `created_at`) VALUES
(1, 2, 'overdue', 'Maintenance was due on 2026-07-05 (Brake Pad Replacement)', '2026-07-06 08:00:00'),
(2, 4, 'upcoming', 'Maintenance due soon on 2026-07-12 (Oil & Filter Change)', '2026-07-06 08:00:00'),
(3, 5, 'overdue', 'Maintenance was due on 2026-04-01 (Transmission Fluid Check)', '2026-04-02 08:00:00');

-- Seed Safety Inspections
INSERT INTO `safety_inspections` (`id`, `vehicle_id`, `inspector_id`, `checklist_result`, `overall_result`, `inspected_at`) VALUES
(1, 1, 3, '{"brakes": "pass", "tires": "pass", "lights": "pass", "steering": "pass", "fluids": "pass"}', 'pass', '2026-07-01'),
(2, 2, 3, '{"brakes": "fail", "tires": "pass", "lights": "pass", "steering": "pass", "fluids": "pass"}', 'fail', '2026-07-08'),
(3, 3, 3, '{"brakes": "pass", "tires": "pass", "lights": "pass", "steering": "pass", "fluids": "pass"}', 'pass', '2026-06-25'),
(4, 4, 3, '{"brakes": "pass", "tires": "fail", "lights": "fail", "steering": "pass", "fluids": "pass"}', 'fail', '2026-07-09'),
(5, 5, 3, '{"brakes": "pass", "tires": "pass", "lights": "pass", "steering": "pass", "fluids": "pass"}', 'pass', '2026-05-15');

-- Seed Incidents
INSERT INTO `incidents` (`id`, `vehicle_id`, `driver_id`, `description`, `severity`, `occurred_at`) VALUES
(1, 2, 2, 'Minor bumper collision during parking at Port Harcourt terminal.', 'minor', '2026-06-10'),
(2, 3, 3, 'Major collision on Ore-Sagamu expressway resulting from brake fade.', 'major', '2026-06-20'),
(3, 5, 3, 'Slipped off wet asphalt on Abuja highway; passenger vehicle sustained body damage.', 'medium', '2026-05-10');

-- Seed Risk Scores
INSERT INTO `risk_scores` (`entity_type`, `entity_id`, `score`, `risk_category`) VALUES
('vehicle', 1, 0, 'low'),
('vehicle', 2, 80, 'high'),
('vehicle', 3, 45, 'medium'),
('vehicle', 4, 40, 'medium'),
('vehicle', 5, 55, 'medium'),
('driver', 1, 0, 'low'),
('driver', 2, 55, 'medium'),
('driver', 3, 100, 'high');
