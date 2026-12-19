-- Community Engagement & Society Configuration Schema (MySQL InnoDB)
-- Covers: Society Amenities Catalog, Polls & Flat Voting, Society Document Vault, Emergency Contacts

CREATE TABLE IF NOT EXISTS society_amenities (
    amenity_record_id INT AUTO_INCREMENT PRIMARY KEY,
    society_id INT NOT NULL,
    amenity_id VARCHAR(64) NOT NULL,
    amenity_name VARCHAR(120) NOT NULL,
    capacity_label VARCHAR(80) NOT NULL DEFAULT '15 Guests',
    rental_fee_inr DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    deposit_inr DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    weekly_quota INT NOT NULL DEFAULT 2,
    description VARCHAR(255) NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_society_amenity_key (society_id, amenity_id),
    CONSTRAINT fk_soc_amenities_society FOREIGN KEY (society_id) REFERENCES societies(society_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS society_polls (
    poll_id INT AUTO_INCREMENT PRIMARY KEY,
    society_id INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT NULL,
    poll_type ENUM('SINGLE', 'MULTIPLE') NOT NULL DEFAULT 'SINGLE',
    is_public_results BOOLEAN NOT NULL DEFAULT TRUE,
    closes_at DATE NULL,
    poll_status ENUM('OPEN', 'CLOSED') NOT NULL DEFAULT 'OPEN',
    created_by_user_id INT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_polls_society_status (society_id, poll_status),
    CONSTRAINT fk_polls_society FOREIGN KEY (society_id) REFERENCES societies(society_id) ON DELETE CASCADE,
    CONSTRAINT fk_polls_creator FOREIGN KEY (created_by_user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS society_poll_options (
    option_id INT AUTO_INCREMENT PRIMARY KEY,
    poll_id INT NOT NULL,
    option_label VARCHAR(200) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    CONSTRAINT fk_poll_options_poll FOREIGN KEY (poll_id) REFERENCES society_polls(poll_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS society_poll_votes (
    vote_id INT AUTO_INCREMENT PRIMARY KEY,
    poll_id INT NOT NULL,
    society_id INT NOT NULL,
    flat_id INT NOT NULL,
    option_id INT NOT NULL,
    voted_by_user_id INT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_poll_flat_option (poll_id, flat_id, option_id),
    INDEX idx_poll_votes_poll_flat (poll_id, flat_id),
    CONSTRAINT fk_poll_votes_poll FOREIGN KEY (poll_id) REFERENCES society_polls(poll_id) ON DELETE CASCADE,
    CONSTRAINT fk_poll_votes_society FOREIGN KEY (society_id) REFERENCES societies(society_id) ON DELETE CASCADE,
    CONSTRAINT fk_poll_votes_flat FOREIGN KEY (flat_id) REFERENCES flats(flat_id) ON DELETE CASCADE,
    CONSTRAINT fk_poll_votes_option FOREIGN KEY (option_id) REFERENCES society_poll_options(option_id) ON DELETE CASCADE,
    CONSTRAINT fk_poll_votes_user FOREIGN KEY (voted_by_user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS society_documents (
    document_id INT AUTO_INCREMENT PRIMARY KEY,
    society_id INT NOT NULL,
    folder_name VARCHAR(80) NOT NULL DEFAULT 'General',
    document_title VARCHAR(200) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_url VARCHAR(500) NOT NULL,
    file_size_label VARCHAR(40) NULL,
    access_scope ENUM('RESIDENT_TENANT', 'OWNER_ONLY') NOT NULL DEFAULT 'RESIDENT_TENANT',
    uploaded_by_user_id INT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_soc_docs_society (society_id, access_scope),
    CONSTRAINT fk_soc_docs_society FOREIGN KEY (society_id) REFERENCES societies(society_id) ON DELETE CASCADE,
    CONSTRAINT fk_soc_docs_uploader FOREIGN KEY (uploaded_by_user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS society_emergency_contacts (
    contact_id INT AUTO_INCREMENT PRIMARY KEY,
    society_id INT NOT NULL,
    title VARCHAR(120) NOT NULL,
    subtitle VARCHAR(200) NULL,
    phone_number VARCHAR(32) NOT NULL,
    icon_name VARCHAR(64) NOT NULL DEFAULT 'call-outline',
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_soc_contacts_society (society_id),
    CONSTRAINT fk_soc_contacts_society FOREIGN KEY (society_id) REFERENCES societies(society_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
