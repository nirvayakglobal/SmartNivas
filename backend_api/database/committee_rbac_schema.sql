-- =================================================================================
-- Smart Nivas — Committee Portfolios & Role-Based Access Control (RBAC) Schema
-- Engine: InnoDB (ACID compliant)
-- =================================================================================

CREATE TABLE IF NOT EXISTS society_roles (
    role_id INT AUTO_INCREMENT PRIMARY KEY,
    society_id INT NOT NULL,
    role_name VARCHAR(80) NOT NULL,
    role_code VARCHAR(40) NOT NULL,
    description VARCHAR(255) NULL,
    is_admin_role BOOLEAN NOT NULL DEFAULT FALSE,
    is_system_default BOOLEAN NOT NULL DEFAULT FALSE,
    web_permissions JSON NOT NULL,
    mobile_permissions JSON NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_society_role_code (society_id, role_code),
    INDEX idx_society_roles_society (society_id),
    CONSTRAINT fk_society_roles_society
        FOREIGN KEY (society_id) REFERENCES societies(society_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS society_committee_assignments (
    assignment_id INT AUTO_INCREMENT PRIMARY KEY,
    society_id INT NOT NULL,
    user_id INT NOT NULL,
    role_id INT NOT NULL,
    portfolio_title VARCHAR(100) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    assigned_by_user_id INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_society_committee_user (society_id, user_id),
    INDEX idx_committee_society_active (society_id, is_active),
    INDEX idx_committee_user_active (user_id, is_active),
    CONSTRAINT fk_committee_society
        FOREIGN KEY (society_id) REFERENCES societies(society_id) ON DELETE CASCADE,
    CONSTRAINT fk_committee_user
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    CONSTRAINT fk_committee_role
        FOREIGN KEY (role_id) REFERENCES society_roles(role_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
