-- =================================================================================
-- Smart Nivas - Security Guard Geofencing & Location Tracking Schema
-- =================================================================================

CREATE TABLE IF NOT EXISTS guard_live_geofence_status (
    guard_user_id INT PRIMARY KEY,
    society_id INT NOT NULL,
    latitude DECIMAL(10, 7) NOT NULL,
    longitude DECIMAL(10, 7) NOT NULL,
    accuracy_meters DECIMAL(8, 2) NULL,
    distance_from_center_meters DECIMAL(10, 2) NULL,
    is_inside_geofence BOOLEAN NOT NULL DEFAULT TRUE,
    geofence_status ENUM('INSIDE', 'OUTSIDE', 'UNCONFIGURED', 'UNKNOWN') NOT NULL DEFAULT 'UNKNOWN',
    last_ping_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_breach_at TIMESTAMP NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_guard_live_society_status (society_id, geofence_status),
    CONSTRAINT fk_guard_live_user FOREIGN KEY (guard_user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    CONSTRAINT fk_guard_live_society FOREIGN KEY (society_id) REFERENCES societies(society_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS guard_geofence_events (
    event_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    society_id INT NOT NULL,
    guard_user_id INT NOT NULL,
    event_type ENUM('HEARTBEAT', 'EXITED_GEOFENCE', 'ENTERED_GEOFENCE') NOT NULL,
    latitude DECIMAL(10, 7) NOT NULL,
    longitude DECIMAL(10, 7) NOT NULL,
    accuracy_meters DECIMAL(8, 2) NULL,
    distance_from_center_meters DECIMAL(10, 2) NULL,
    is_inside_geofence BOOLEAN NOT NULL,
    recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_geofence_events_society_time (society_id, recorded_at),
    INDEX idx_geofence_events_guard_time (guard_user_id, recorded_at),
    INDEX idx_geofence_events_type_time (society_id, event_type, recorded_at),
    CONSTRAINT fk_geofence_event_society FOREIGN KEY (society_id) REFERENCES societies(society_id) ON DELETE CASCADE,
    CONSTRAINT fk_geofence_event_guard FOREIGN KEY (guard_user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
