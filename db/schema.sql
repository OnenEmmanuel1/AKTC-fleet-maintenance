CREATE DATABASE IF NOT EXISTS `aktc_fleet_db`;
USE `aktc_fleet_db`;

CREATE TABLE IF NOT EXISTS `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(255) NOT NULL,
  `email` VARCHAR(255) UNIQUE NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('management', 'maintenance_officer', 'safety_officer', 'driver') NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `vehicles` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `plate_number` VARCHAR(50) UNIQUE NOT NULL,
  `model` VARCHAR(100) NOT NULL,
  `year` INT NOT NULL,
  `assigned_route` VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `drivers` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL UNIQUE,
  `license_number` VARCHAR(50) UNIQUE NOT NULL,
  `license_expiry` DATE NOT NULL,
  `training_completed` BOOLEAN DEFAULT FALSE,
  `compliance_expiry` DATE NOT NULL,
  `assigned_vehicle_id` INT UNIQUE DEFAULT NULL,
  CONSTRAINT `fk_drivers_users` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_drivers_vehicles` FOREIGN KEY (`assigned_vehicle_id`) REFERENCES `vehicles`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `maintenance_records` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `vehicle_id` INT NOT NULL,
  `service_type` VARCHAR(100) NOT NULL,
  `cost` DECIMAL(10, 2) NOT NULL,
  `serviced_at` DATE NOT NULL,
  `next_due_at` DATE NOT NULL,
  CONSTRAINT `fk_maintenance_records_vehicles` FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `maintenance_alerts` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `vehicle_id` INT NOT NULL,
  `status` ENUM('upcoming', 'overdue', 'cleared') NOT NULL DEFAULT 'upcoming',
  `description` VARCHAR(255) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_maintenance_alerts_vehicles` FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `safety_inspections` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `vehicle_id` INT NOT NULL,
  `inspector_id` INT NOT NULL,
  `checklist_result` JSON NOT NULL,
  `overall_result` ENUM('pass', 'fail') NOT NULL,
  `inspected_at` DATE NOT NULL,
  CONSTRAINT `fk_safety_inspections_vehicles` FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_safety_inspections_users` FOREIGN KEY (`inspector_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `incidents` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `vehicle_id` INT NOT NULL,
  `driver_id` INT NOT NULL,
  `description` TEXT NOT NULL,
  `severity` ENUM('minor', 'medium', 'major') NOT NULL,
  `occurred_at` DATE NOT NULL,
  CONSTRAINT `fk_incidents_vehicles` FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_incidents_drivers` FOREIGN KEY (`driver_id`) REFERENCES `drivers`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `risk_scores` (
  `riskScoreId` INT AUTO_INCREMENT PRIMARY KEY,
  `vehicleId` INT NULL,
  `driverId` INT NULL,
  `score` DECIMAL(5,2) NOT NULL,
  `riskCategory` ENUM('Low', 'Medium', 'High') NOT NULL,
  `calculatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_risk_scores_vehicles` FOREIGN KEY (`vehicleId`) REFERENCES `vehicles`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_risk_scores_drivers` FOREIGN KEY (`driverId`) REFERENCES `drivers`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
