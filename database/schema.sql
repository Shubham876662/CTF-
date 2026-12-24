-- AutoCTF Backend Database Schema (authoritative)
--
-- GENERATED FROM the SQLAlchemy ORM models in
-- autoctf/backend/app/models/db.py via the initial Alembic migration
-- (backend/alembic/versions/*_initial_schema_from_orm_models.py).
--
-- Do not edit by hand. To change the schema:
--   1. Edit the ORM models in autoctf/backend/app/models/db.py
--   2. Run:  alembic revision --autogenerate -m "describe change"
--   3. Run:  alembic upgrade head
--
-- This file shows the SQLite dialect (the default development database).
-- For PostgreSQL, set DATABASE_URL to your server and run
-- `alembic upgrade head`; Alembic renders the correct dialect automatically.
--
-- History: the previous hand-written 24-table schema.sql was incompatible
-- with the backend (it lacked users.role, events.description,
-- challenge.event_id / design_id / delivery, and used different table
-- layouts). It has been replaced by this ORM-derived schema so that the
-- database, the ORM, and the migrations are a single source of truth.
CREATE TABLE alembic_version (
    version_num VARCHAR(32) NOT NULL, 
    CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num)
);

-- Running upgrade  -> 13367002e92f

CREATE TABLE audit_logs (
    id VARCHAR(36) NOT NULL, 
    actor_user_id VARCHAR(36) NOT NULL, 
    action VARCHAR(100) NOT NULL, 
    entity_id VARCHAR(64) NOT NULL, 
    details TEXT NOT NULL, 
    created_at DATETIME NOT NULL, 
    PRIMARY KEY (id)
);

CREATE TABLE categories (
    id VARCHAR(36) NOT NULL, 
    slug VARCHAR(40) NOT NULL, 
    name VARCHAR(80) NOT NULL, 
    PRIMARY KEY (id), 
    UNIQUE (slug)
);

CREATE TABLE challenge_templates (
    id VARCHAR(80) NOT NULL, 
    version VARCHAR(30) NOT NULL, 
    category VARCHAR(40) NOT NULL, 
    status VARCHAR(20) NOT NULL, 
    spec JSON NOT NULL, 
    PRIMARY KEY (id)
);

CREATE TABLE designs (
    id VARCHAR(36) NOT NULL, 
    template_id VARCHAR(80) NOT NULL, 
    template_version VARCHAR(30) NOT NULL, 
    seed INTEGER NOT NULL, 
    source VARCHAR(30) NOT NULL, 
    design_hash VARCHAR(64) NOT NULL, 
    design_json JSON NOT NULL, 
    created_at DATETIME NOT NULL, 
    PRIMARY KEY (id)
);

CREATE TABLE llm_calls (
    id VARCHAR(36) NOT NULL, 
    prompt_hash VARCHAR(64) NOT NULL, 
    provider VARCHAR(40) NOT NULL, 
    model VARCHAR(80) NOT NULL, 
    latency_ms INTEGER NOT NULL, 
    prompt_tokens INTEGER NOT NULL, 
    completion_tokens INTEGER NOT NULL, 
    schema_valid BOOLEAN NOT NULL, 
    created_at DATETIME NOT NULL, 
    PRIMARY KEY (id)
);

CREATE TABLE users (
    id VARCHAR(36) NOT NULL, 
    full_name VARCHAR(150) NOT NULL, 
    email VARCHAR(255) NOT NULL, 
    password_hash VARCHAR(255) NOT NULL, 
    role VARCHAR(30) NOT NULL, 
    created_at DATETIME NOT NULL, 
    PRIMARY KEY (id)
);

CREATE UNIQUE INDEX ix_users_email ON users (email);

CREATE TABLE events (
    id VARCHAR(36) NOT NULL, 
    organizer_id VARCHAR(36) NOT NULL, 
    name VARCHAR(200) NOT NULL, 
    slug VARCHAR(220) NOT NULL, 
    description TEXT NOT NULL, 
    status VARCHAR(30) NOT NULL, 
    max_team_size INTEGER NOT NULL, 
    created_at DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(organizer_id) REFERENCES users (id)
);

CREATE UNIQUE INDEX ix_events_slug ON events (slug);

CREATE TABLE challenges (
    id VARCHAR(36) NOT NULL, 
    event_id VARCHAR(36) NOT NULL, 
    design_id VARCHAR(36) NOT NULL, 
    template_id VARCHAR(80) NOT NULL, 
    title VARCHAR(200) NOT NULL, 
    description TEXT NOT NULL, 
    category VARCHAR(40) NOT NULL, 
    delivery VARCHAR(20) NOT NULL, 
    difficulty VARCHAR(20) NOT NULL, 
    points INTEGER NOT NULL, 
    status VARCHAR(30) NOT NULL, 
    image_digest VARCHAR(128), 
    file_path TEXT, 
    created_at DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(design_id) REFERENCES designs (id), 
    FOREIGN KEY(event_id) REFERENCES events (id)
);

CREATE INDEX ix_challenges_event_id ON challenges (event_id);

CREATE TABLE generation_jobs (
    id VARCHAR(36) NOT NULL, 
    event_id VARCHAR(36) NOT NULL, 
    created_by VARCHAR(36) NOT NULL, 
    request_payload JSON NOT NULL, 
    status VARCHAR(30) NOT NULL, 
    generated_challenge_ids JSON NOT NULL, 
    error_message TEXT, 
    created_at DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(created_by) REFERENCES users (id), 
    FOREIGN KEY(event_id) REFERENCES events (id)
);

CREATE INDEX ix_generation_jobs_event_id ON generation_jobs (event_id);

CREATE TABLE teams (
    id VARCHAR(36) NOT NULL, 
    event_id VARCHAR(36) NOT NULL, 
    name VARCHAR(120) NOT NULL, 
    invite_code VARCHAR(32) NOT NULL, 
    captain_id VARCHAR(36) NOT NULL, 
    created_at DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(captain_id) REFERENCES users (id), 
    FOREIGN KEY(event_id) REFERENCES events (id), 
    CONSTRAINT uq_team_event_name UNIQUE (event_id, name), 
    UNIQUE (invite_code)
);

CREATE INDEX ix_teams_event_id ON teams (event_id);

CREATE TABLE challenge_hints (
    id VARCHAR(36) NOT NULL, 
    challenge_id VARCHAR(36) NOT NULL, 
    level INTEGER NOT NULL, 
    content TEXT NOT NULL, 
    penalty_points INTEGER NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(challenge_id) REFERENCES challenges (id)
);

CREATE INDEX ix_challenge_hints_challenge_id ON challenge_hints (challenge_id);

CREATE TABLE challenge_instances (
    id VARCHAR(36) NOT NULL, 
    event_id VARCHAR(36) NOT NULL, 
    challenge_id VARCHAR(36) NOT NULL, 
    team_id VARCHAR(64) NOT NULL, 
    container_id VARCHAR(120) NOT NULL, 
    access_url TEXT NOT NULL, 
    instance_nonce VARCHAR(64) NOT NULL, 
    status VARCHAR(30) NOT NULL, 
    expires_at DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(challenge_id) REFERENCES challenges (id), 
    FOREIGN KEY(event_id) REFERENCES events (id)
);

CREATE INDEX ix_challenge_instances_challenge_id ON challenge_instances (challenge_id);

CREATE INDEX ix_challenge_instances_event_id ON challenge_instances (event_id);

CREATE INDEX ix_challenge_instances_team_id ON challenge_instances (team_id);

CREATE TABLE difficulty_predictions (
    id VARCHAR(36) NOT NULL, 
    challenge_id VARCHAR(36) NOT NULL, 
    features_json JSON NOT NULL, 
    rule_version VARCHAR(40) NOT NULL, 
    predicted_level VARCHAR(20) NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(challenge_id) REFERENCES challenges (id), 
    UNIQUE (challenge_id)
);

CREATE TABLE docker_images (
    id VARCHAR(36) NOT NULL, 
    challenge_id VARCHAR(36) NOT NULL, 
    image_tag VARCHAR(180) NOT NULL, 
    image_digest VARCHAR(128) NOT NULL, 
    approved BOOLEAN NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(challenge_id) REFERENCES challenges (id)
);

CREATE INDEX ix_docker_images_challenge_id ON docker_images (challenge_id);

CREATE TABLE event_registrations (
    id VARCHAR(36) NOT NULL, 
    event_id VARCHAR(36) NOT NULL, 
    user_id VARCHAR(36) NOT NULL, 
    team_id VARCHAR(36), 
    registered_at DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(event_id) REFERENCES events (id), 
    FOREIGN KEY(team_id) REFERENCES teams (id), 
    FOREIGN KEY(user_id) REFERENCES users (id), 
    CONSTRAINT uq_reg_event_user UNIQUE (event_id, user_id)
);

CREATE INDEX ix_event_registrations_event_id ON event_registrations (event_id);

CREATE INDEX ix_event_registrations_user_id ON event_registrations (user_id);

CREATE TABLE hint_unlocks (
    id VARCHAR(36) NOT NULL, 
    event_id VARCHAR(36) NOT NULL, 
    challenge_id VARCHAR(36) NOT NULL, 
    team_id VARCHAR(64) NOT NULL, 
    user_id VARCHAR(36) NOT NULL, 
    level INTEGER NOT NULL, 
    penalty_points INTEGER NOT NULL, 
    unlocked_at DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(challenge_id) REFERENCES challenges (id), 
    FOREIGN KEY(event_id) REFERENCES events (id), 
    FOREIGN KEY(user_id) REFERENCES users (id), 
    CONSTRAINT uq_hint_team_challenge_level UNIQUE (team_id, challenge_id, level)
);

CREATE INDEX ix_hint_unlocks_challenge_id ON hint_unlocks (challenge_id);

CREATE INDEX ix_hint_unlocks_event_id ON hint_unlocks (event_id);

CREATE INDEX ix_hint_unlocks_team_id ON hint_unlocks (team_id);

CREATE TABLE instance_flags (
    id VARCHAR(36) NOT NULL, 
    instance_id VARCHAR(36), 
    team_id VARCHAR(64) NOT NULL, 
    challenge_id VARCHAR(36) NOT NULL, 
    flag_digest VARCHAR(128) NOT NULL, 
    instance_nonce VARCHAR(66) NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(challenge_id) REFERENCES challenges (id), 
    CONSTRAINT uq_flag_team_challenge UNIQUE (team_id, challenge_id)
);

CREATE TABLE otp_codes (
    id VARCHAR(36) NOT NULL, 
    email VARCHAR(255) NOT NULL, 
    code VARCHAR(10) NOT NULL, 
    expires_at DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    UNIQUE (email)
);

CREATE INDEX ix_instance_flags_challenge_id ON instance_flags (challenge_id);

CREATE INDEX ix_instance_flags_team_id ON instance_flags (team_id);

CREATE TABLE quality_checks (
    id VARCHAR(36) NOT NULL, 
    challenge_id VARCHAR(36) NOT NULL, 
    report_json JSON NOT NULL, 
    total_score FLOAT NOT NULL, 
    validation_status VARCHAR(30) NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(challenge_id) REFERENCES challenges (id), 
    UNIQUE (challenge_id)
);

CREATE TABLE scores (
    id VARCHAR(36) NOT NULL, 
    event_id VARCHAR(36) NOT NULL, 
    team_id VARCHAR(64) NOT NULL, 
    team_name VARCHAR(150) NOT NULL, 
    challenge_id VARCHAR(36) NOT NULL, 
    points INTEGER NOT NULL, 
    awarded_at DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(challenge_id) REFERENCES challenges (id), 
    FOREIGN KEY(event_id) REFERENCES events (id), 
    CONSTRAINT uq_score_team_challenge UNIQUE (team_id, challenge_id)
);

CREATE INDEX ix_scores_challenge_id ON scores (challenge_id);

CREATE INDEX ix_scores_event_id ON scores (event_id);

CREATE INDEX ix_scores_team_id ON scores (team_id);

CREATE TABLE submissions (
    id VARCHAR(36) NOT NULL, 
    event_id VARCHAR(36) NOT NULL, 
    challenge_id VARCHAR(36) NOT NULL, 
    user_id VARCHAR(36) NOT NULL, 
    team_id VARCHAR(64) NOT NULL, 
    flag_digest VARCHAR(128) NOT NULL, 
    is_correct BOOLEAN NOT NULL, 
    points_awarded INTEGER NOT NULL, 
    submitted_at DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(challenge_id) REFERENCES challenges (id), 
    FOREIGN KEY(event_id) REFERENCES events (id), 
    FOREIGN KEY(user_id) REFERENCES users (id)
);

CREATE INDEX ix_submissions_challenge_id ON submissions (challenge_id);

CREATE INDEX ix_submissions_event_id ON submissions (event_id);

CREATE INDEX ix_submissions_team_id ON submissions (team_id);

CREATE TABLE team_members (
    id VARCHAR(36) NOT NULL, 
    team_id VARCHAR(36) NOT NULL, 
    user_id VARCHAR(36) NOT NULL, 
    role VARCHAR(20) NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(team_id) REFERENCES teams (id), 
    FOREIGN KEY(user_id) REFERENCES users (id), 
    CONSTRAINT uq_team_member UNIQUE (team_id, user_id)
);

CREATE INDEX ix_team_members_team_id ON team_members (team_id);

CREATE INDEX ix_team_members_user_id ON team_members (user_id);

INSERT INTO alembic_version (version_num) VALUES ('13367002e92f') RETURNING version_num;

