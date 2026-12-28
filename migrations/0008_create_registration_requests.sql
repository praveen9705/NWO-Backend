CREATE TABLE registration_requests (
    id INTEGER PRIMARY KEY,
    player_id INTEGER NOT NULL,
    alliance_id INTEGER NOT NULL,
    registration_type TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TEXT,

    FOREIGN KEY (player_id) REFERENCES player_profiles(id),
    FOREIGN KEY (alliance_id) REFERENCES alliances(id),

    CHECK (registration_type IN ('player', 'leader')),

    CHECK (status IN (
        'pending_leader',
        'pending_recruitment',
        'pending_admin',
        'approved',
        'rejected',
        'cancelled'
    )),

    CHECK (
        (
            registration_type = 'player'
            AND status IN (
                'pending_leader',
                'pending_recruitment',
                'approved',
                'rejected',
                'cancelled'
            )
        )
        OR
        (
            registration_type = 'leader'
            AND status IN (
                'pending_admin',
                'approved',
                'rejected',
                'cancelled'
            )
        )
    )
) STRICT;

CREATE UNIQUE INDEX idx_pending_registration
ON registration_requests(player_id)
WHERE status IN (
    'pending_leader',
    'pending_recruitment',
    'pending_admin'
);

CREATE INDEX idx_registration_alliance_status
ON registration_requests(alliance_id, status);

CREATE INDEX idx_registration_status
ON registration_requests(status, created_at);

CREATE TABLE registration_reviews (
    id INTEGER PRIMARY KEY,
    request_id INTEGER NOT NULL,
    reviewer_user_id INTEGER NOT NULL,
    review_stage TEXT NOT NULL,
    decision TEXT NOT NULL,
    remarks TEXT,
    reviewed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (request_id)
        REFERENCES registration_requests(id),

    FOREIGN KEY (reviewer_user_id)
        REFERENCES users(id),

    CHECK (review_stage IN (
        'leader',
        'recruitment',
        'admin'
    )),

    CHECK (decision IN ('approved', 'rejected')),

    UNIQUE (request_id, review_stage)
) STRICT;

CREATE TABLE user_badges (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL,
    badge_type TEXT NOT NULL,
    granted_by INTEGER NOT NULL,
    granted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revoked_by INTEGER,
    revoked_at TEXT,

    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (granted_by) REFERENCES users(id),
    FOREIGN KEY (revoked_by) REFERENCES users(id),

    CHECK (badge_type IN ('recruiter'))
) STRICT;

CREATE UNIQUE INDEX idx_active_user_badges
ON user_badges(user_id, badge_type)
WHERE revoked_at IS NULL;
