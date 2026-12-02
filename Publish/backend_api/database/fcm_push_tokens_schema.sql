-- Smart Nivas - Mobile Device FCM Push Tokens Schema
-- Stores native Firebase Cloud Messaging (FCM) device registration tokens
-- for Resident Members and Security Guards to eliminate 2.5-second polling.

CREATE TABLE IF NOT EXISTS device_fcm_tokens (
    token_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    society_id INT NULL,
    flat_id INT NULL,
    user_role VARCHAR(40) NOT NULL,
    device_token VARCHAR(512) NOT NULL,
    platform ENUM('ANDROID', 'IOS', 'WEB') NOT NULL DEFAULT 'ANDROID',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_device_fcm_token (device_token),
    INDEX idx_fcm_flat_active (flat_id, is_active),
    INDEX idx_fcm_society_role_active (society_id, user_role, is_active),
    INDEX idx_fcm_user_active (user_id, is_active),
    CONSTRAINT fk_device_fcm_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
