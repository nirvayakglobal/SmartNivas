-- Amenities, Flat Vehicles & Visitor Parking Persistence Schema (MySQL InnoDB)

CREATE TABLE IF NOT EXISTS amenity_bookings (
    booking_id INT AUTO_INCREMENT PRIMARY KEY,
    society_id INT NOT NULL,
    flat_id INT NOT NULL,
    user_id INT NOT NULL,
    amenity_id VARCHAR(64) NOT NULL,
    amenity_name VARCHAR(120) NOT NULL,
    booking_date DATE NOT NULL,
    time_slot VARCHAR(64) NOT NULL,
    rental_fee_inr DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    deposit_inr DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    booking_status ENUM('CONFIRMED', 'PENDING', 'CANCELLED') NOT NULL DEFAULT 'CONFIRMED',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_amenity_society_date (society_id, amenity_id, booking_date),
    INDEX idx_amenity_flat (flat_id),
    CONSTRAINT fk_amenity_bookings_society FOREIGN KEY (society_id) REFERENCES societies(society_id) ON DELETE CASCADE,
    CONSTRAINT fk_amenity_bookings_flat FOREIGN KEY (flat_id) REFERENCES flats(flat_id) ON DELETE CASCADE,
    CONSTRAINT fk_amenity_bookings_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS flat_vehicles (
    vehicle_id INT AUTO_INCREMENT PRIMARY KEY,
    society_id INT NOT NULL,
    flat_id INT NOT NULL,
    user_id INT NOT NULL,
    vehicle_type ENUM('2-Wheeler', '4-Wheeler', 'EV', 'OTHER') NOT NULL DEFAULT '4-Wheeler',
    make_model VARCHAR(120) NOT NULL,
    plate_number VARCHAR(32) NOT NULL,
    assigned_bay VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    rfid_status ENUM('PENDING_VERIFICATION', 'ISSUED', 'REJECTED') NOT NULL DEFAULT 'PENDING_VERIFICATION',
    rc_photo_url VARCHAR(500) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_society_plate (society_id, plate_number),
    INDEX idx_vehicles_flat (flat_id),
    CONSTRAINT fk_flat_vehicles_society FOREIGN KEY (society_id) REFERENCES societies(society_id) ON DELETE CASCADE,
    CONSTRAINT fk_flat_vehicles_flat FOREIGN KEY (flat_id) REFERENCES flats(flat_id) ON DELETE CASCADE,
    CONSTRAINT fk_flat_vehicles_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS visitor_parking_passes (
    pass_id INT AUTO_INCREMENT PRIMARY KEY,
    society_id INT NOT NULL,
    flat_id INT NOT NULL,
    user_id INT NOT NULL,
    guest_name VARCHAR(120) NOT NULL,
    slot_window VARCHAR(100) NOT NULL,
    bay_code VARCHAR(32) NOT NULL,
    pass_status ENUM('ACTIVE', 'EXPIRED', 'CANCELLED') NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_vpark_society_flat (society_id, flat_id),
    CONSTRAINT fk_vpark_society FOREIGN KEY (society_id) REFERENCES societies(society_id) ON DELETE CASCADE,
    CONSTRAINT fk_vpark_flat FOREIGN KEY (flat_id) REFERENCES flats(flat_id) ON DELETE CASCADE,
    CONSTRAINT fk_vpark_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
