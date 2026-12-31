-- AMPRIORA SQL Schema (MySQL 8.0+ / utf8mb4)

CREATE TABLE IF NOT EXISTS users (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('student', 'mentor', 'recruiter', 'admin') NOT NULL DEFAULT 'student',
    status ENUM('active', 'suspended') NOT NULL DEFAULT 'active',
    email_verified TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_users_role_status (role, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS auth_sessions (
    token VARCHAR(128) PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    role ENUM('student', 'mentor', 'recruiter', 'admin') NOT NULL,
    expires_at DATETIME NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_sessions_user (user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_profiles (
    user_id BIGINT UNSIGNED PRIMARY KEY,
    handle VARCHAR(120) NOT NULL,
    university VARCHAR(200) DEFAULT '',
    headline VARCHAR(255) DEFAULT '',
    bio TEXT,
    target_company_id VARCHAR(120) DEFAULT '',
    weekly_study_hours INT NOT NULL DEFAULT 10,
    xp INT NOT NULL DEFAULT 0,
    streak_days INT NOT NULL DEFAULT 1,
    calibration_completed TINYINT(1) NOT NULL DEFAULT 0,
    calibration_json JSON NULL,
    links_json JSON NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_skills (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    name VARCHAR(150) NOT NULL,
    level INT NOT NULL DEFAULT 60,
    category VARCHAR(80) NOT NULL DEFAULT 'Technical',
    verified TINYINT(1) NOT NULL DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_skill (user_id, name),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS profile_items (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    item_type ENUM('project', 'experience', 'achievement', 'education', 'certification') NOT NULL,
    external_id VARCHAR(100) DEFAULT '',
    title VARCHAR(220) NOT NULL,
    subtitle VARCHAR(220) DEFAULT '',
    period VARCHAR(120) DEFAULT '',
    description TEXT,
    metadata_json JSON NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_profile_items_user_type (user_id, item_type),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS dream_tracks (
    id VARCHAR(120) PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    company VARCHAR(160) NOT NULL,
    role_title VARCHAR(180) NOT NULL,
    sector VARCHAR(80) NOT NULL DEFAULT 'Tech',
    location VARCHAR(150) DEFAULT 'India / Hybrid',
    avg_comp VARCHAR(120) DEFAULT 'Competitive',
    required_skills_json JSON NOT NULL,
    weekly_tasks_json JSON NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_tracks_user (user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS roadmap_progress (
    user_id BIGINT UNSIGNED NOT NULL,
    task_id VARCHAR(120) NOT NULL,
    completed TINYINT(1) NOT NULL DEFAULT 1,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, task_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assessment_records (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    assessment_id VARCHAR(100) NOT NULL,
    sector VARCHAR(80) NOT NULL DEFAULT 'Tech',
    score_pct INT NOT NULL,
    passed TINYINT(1) NOT NULL DEFAULT 0,
    violations INT NOT NULL DEFAULT 0,
    taken_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_assess_user_id (user_id, assessment_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS opportunities (
    id VARCHAR(100) PRIMARY KEY,
    posted_by_user_id BIGINT UNSIGNED NULL,
    posted_by_label VARCHAR(160) NOT NULL,
    opp_type VARCHAR(60) NOT NULL DEFAULT 'Job',
    sector VARCHAR(80) NOT NULL DEFAULT 'Tech',
    title VARCHAR(200) NOT NULL,
    org VARCHAR(160) NOT NULL,
    location VARCHAR(160) DEFAULT 'Remote',
    deadline VARCHAR(100) DEFAULT 'Open',
    stipend VARCHAR(120) DEFAULT 'Competitive',
    eligibility VARCHAR(255) DEFAULT '',
    req_skills_json JSON NOT NULL,
    apply_url VARCHAR(500) DEFAULT 'https://ampriora.io/apply',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_opp_sector (sector, opp_type),
    FOREIGN KEY (posted_by_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS opportunity_actions (
    user_id BIGINT UNSIGNED NOT NULL,
    opportunity_id VARCHAR(100) NOT NULL,
    saved TINYINT(1) NOT NULL DEFAULT 0,
    applied TINYINT(1) NOT NULL DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, opportunity_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (opportunity_id) REFERENCES opportunities(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sprint_submissions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    sprint_id VARCHAR(120) NOT NULL,
    sector VARCHAR(80) NOT NULL DEFAULT 'Tech',
    title VARCHAR(220) NOT NULL,
    summary TEXT NOT NULL,
    proof_link VARCHAR(500) DEFAULT '',
    status ENUM('Active', 'Pending', 'Verified', 'Needs Revision') NOT NULL DEFAULT 'Pending',
    score INT NULL,
    feedback TEXT,
    reviewed_by BIGINT UNSIGNED NULL,
    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    reviewed_at TIMESTAMP NULL,
    INDEX idx_sprint_user (user_id, sprint_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS speech_sessions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    module_id VARCHAR(100) NOT NULL,
    score INT NOT NULL,
    wpm INT NOT NULL DEFAULT 130,
    fillers INT NOT NULL DEFAULT 0,
    transcript TEXT,
    recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_speech_user (user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS interview_records (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    round_type VARCHAR(80) NOT NULL,
    sector VARCHAR(80) NOT NULL DEFAULT 'Tech',
    score INT NOT NULL DEFAULT 0,
    notes TEXT,
    recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_interview_user (user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS community_posts (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    author_name VARCHAR(160) NOT NULL,
    tag VARCHAR(80) NOT NULL DEFAULT 'General',
    content TEXT NOT NULL,
    likes_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS direct_messages (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    sender_user_id BIGINT UNSIGNED NOT NULL,
    recipient_user_id BIGINT UNSIGNED NULL,
    recipient_name VARCHAR(160) NOT NULL,
    recipient_role VARCHAR(120) DEFAULT '',
    message_text TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_dm_sender (sender_user_id),
    FOREIGN KEY (sender_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mentor_sessions (
    id VARCHAR(100) PRIMARY KEY,
    mentor_user_id BIGINT UNSIGNED NULL,
    student_name VARCHAR(160) NOT NULL,
    sector VARCHAR(80) NOT NULL DEFAULT 'Tech',
    topic VARCHAR(220) NOT NULL,
    scheduled_slot VARCHAR(120) NOT NULL,
    mode VARCHAR(120) DEFAULT 'Video + Coaching',
    mentor_notes TEXT,
    status ENUM('Pending', 'Upcoming', 'Confirmed', 'Completed') NOT NULL DEFAULT 'Upcoming',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (mentor_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mentor_mentees (
    id VARCHAR(100) PRIMARY KEY,
    mentor_user_id BIGINT UNSIGNED NOT NULL,
    student_name VARCHAR(160) NOT NULL,
    student_email VARCHAR(190) DEFAULT '',
    college VARCHAR(180) DEFAULT '',
    sector VARCHAR(80) NOT NULL DEFAULT 'Tech',
    target_role VARCHAR(200) DEFAULT '',
    readiness_pct INT NOT NULL DEFAULT 50,
    priority_gap VARCHAR(160) DEFAULT '',
    status VARCHAR(60) NOT NULL DEFAULT 'On Track',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_mm_mentor (mentor_user_id),
    FOREIGN KEY (mentor_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mentor_assignments (
    id VARCHAR(100) PRIMARY KEY,
    mentor_user_id BIGINT UNSIGNED NOT NULL,
    student_name VARCHAR(160) NOT NULL,
    assignment_type ENUM('sprint', 'assessment', 'milestone') NOT NULL DEFAULT 'sprint',
    sector VARCHAR(80) NOT NULL DEFAULT 'Tech',
    title VARCHAR(220) NOT NULL,
    due_date VARCHAR(80) DEFAULT '48 hours',
    notes TEXT,
    status ENUM('Assigned', 'Completed') NOT NULL DEFAULT 'Assigned',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ma_mentor (mentor_user_id),
    FOREIGN KEY (mentor_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_announcements (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    author_user_id BIGINT UNSIGNED NULL,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    audience VARCHAR(80) NOT NULL DEFAULT 'All Users',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_request_logs (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NULL,
    mode VARCHAR(80) NOT NULL,
    provider_requested VARCHAR(40) NOT NULL,
    provider_used VARCHAR(40) NOT NULL,
    model_used VARCHAR(120) NOT NULL,
    prompt_preview VARCHAR(500) DEFAULT '',
    status VARCHAR(40) NOT NULL DEFAULT 'ok',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_resume_feedback (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NULL,
    sector VARCHAR(80) NOT NULL DEFAULT 'Tech',
    target_role VARCHAR(200) DEFAULT '',
    target_company VARCHAR(200) DEFAULT '',
    source_type VARCHAR(40) NOT NULL DEFAULT 'experience',
    original_text TEXT NOT NULL,
    suggested_text TEXT NOT NULL,
    final_text TEXT NOT NULL,
    action VARCHAR(40) NOT NULL DEFAULT 'accepted',
    mentor_rating TINYINT UNSIGNED NULL,
    provider_used VARCHAR(40) DEFAULT '',
    model_used VARCHAR(120) DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_arf_action_sector (action, sector),
    INDEX idx_arf_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS community_comments (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    post_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NULL,
    author_name VARCHAR(160) NOT NULL,
    comment_text TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_cc_post (post_id),
    FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS custom_sprints (
    id VARCHAR(100) PRIMARY KEY,
    created_by_user_id BIGINT UNSIGNED NULL,
    posted_by VARCHAR(160) NOT NULL DEFAULT 'Verified Mentor',
    sector VARCHAR(80) NOT NULL DEFAULT 'Tech',
    difficulty VARCHAR(60) NOT NULL DEFAULT 'Intermediate',
    title VARCHAR(220) NOT NULL,
    reward_xp INT NOT NULL DEFAULT 85,
    badge_title VARCHAR(180) NOT NULL DEFAULT '',
    skill_boost VARCHAR(160) NOT NULL DEFAULT 'System Design',
    brief TEXT NOT NULL,
    deliverable VARCHAR(255) DEFAULT 'Summary note + proof URL',
    rubric_json JSON NULL,
    steps_json JSON NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS email_otps (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(190) NOT NULL,
    purpose ENUM('signup', 'login', 'reset') NOT NULL DEFAULT 'signup',
    code_hash VARCHAR(255) NOT NULL,
    verify_token VARCHAR(128) DEFAULT '',
    attempts INT NOT NULL DEFAULT 0,
    expires_at DATETIME NOT NULL,
    verified_at DATETIME NULL,
    used_at DATETIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_email_otps_lookup (email, purpose, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_coach_feedback (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NULL,
    mode VARCHAR(80) NOT NULL DEFAULT 'career_coach',
    prompt_text TEXT NOT NULL,
    reply_text TEXT NOT NULL,
    rating ENUM('up', 'down') NOT NULL DEFAULT 'up',
    provider_used VARCHAR(40) DEFAULT '',
    model_used VARCHAR(120) DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_acf_rating_mode (rating, mode),
    INDEX idx_acf_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS proctor_audit_logs (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    exam_key VARCHAR(120) NOT NULL,
    exam_title VARCHAR(220) NOT NULL DEFAULT '',
    event_type VARCHAR(60) NOT NULL,
    severity VARCHAR(24) NOT NULL DEFAULT 'warning',
    details VARCHAR(500) DEFAULT '',
    strike_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_pal_user (user_id, created_at),
    INDEX idx_pal_created (created_at),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_chat_history (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    assistant_type ENUM('coach', 'guide') NOT NULL DEFAULT 'coach',
    session_id VARCHAR(120) NOT NULL,
    title VARCHAR(220) NOT NULL DEFAULT 'New Conversation',
    language VARCHAR(16) NOT NULL DEFAULT 'en',
    messages_json JSON NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_ai_hist_user_sess (user_id, session_id),
    INDEX idx_ai_hist_lookup (user_id, assistant_type, updated_at),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
