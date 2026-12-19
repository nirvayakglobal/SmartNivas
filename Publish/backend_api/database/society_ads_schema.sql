-- =================================================================================
-- Smart Nivas — Society Advertisements & Revenue Tracking Schema
-- Engine: InnoDB (ACID compliant)
-- =================================================================================

CREATE TABLE IF NOT EXISTS society_advertisements (
    ad_id INT AUTO_INCREMENT PRIMARY KEY,
    society_id INT NOT NULL,
    advertiser_name VARCHAR(150) NOT NULL,
    ad_title VARCHAR(180) NOT NULL,
    ad_description TEXT NULL,
    banner_image_url VARCHAR(512) NULL,
    cta_label VARCHAR(60) NULL DEFAULT 'Learn More',
    target_url VARCHAR(512) NULL,
    contact_phone VARCHAR(30) NULL,
    contact_email VARCHAR(150) NULL,
    earning_amount_inr DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    received_amount_inr DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    payment_status ENUM('PENDING', 'RECEIVED', 'PARTIAL') NOT NULL DEFAULT 'PENDING',
    payment_reference VARCHAR(120) NULL,
    payment_received_date DATE NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    impression_count INT NOT NULL DEFAULT 0,
    click_count INT NOT NULL DEFAULT 0,
    useful_count INT NOT NULL DEFAULT 0,
    not_useful_count INT NOT NULL DEFAULT 0,
    created_by_user_id INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_society_ads_active_window (society_id, is_active, start_date, end_date),
    INDEX idx_society_ads_payment (society_id, payment_status, start_date),
    CONSTRAINT fk_society_ads_society
        FOREIGN KEY (society_id) REFERENCES societies(society_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS society_ad_feedback (
    feedback_id INT AUTO_INCREMENT PRIMARY KEY,
    ad_id INT NOT NULL,
    society_id INT NOT NULL,
    user_id INT NOT NULL,
    feedback_type ENUM('USEFUL', 'NOT_USEFUL') NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_ad_user_feedback (ad_id, user_id),
    INDEX idx_ad_feedback_society_user (society_id, user_id),
    CONSTRAINT fk_ad_feedback_ad
        FOREIGN KEY (ad_id) REFERENCES society_advertisements(ad_id) ON DELETE CASCADE,
    CONSTRAINT fk_ad_feedback_society
        FOREIGN KEY (society_id) REFERENCES societies(society_id) ON DELETE CASCADE,
    CONSTRAINT fk_ad_feedback_user
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
