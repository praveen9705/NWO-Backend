CREATE TABLE player_profiles (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE,
    short_id TEXT NOT NULL UNIQUE,
    game_name TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id),

    CHECK (
        length(short_id) > 0
        AND short_id NOT GLOB '*[^a-zA-Z0-9]*'
    ),
    CHECK (length(trim(game_name)) > 0)
) STRICT;

CREATE TABLE alliance_memberships (
    id INTEGER PRIMARY KEY,
    alliance_id INTEGER NOT NULL,
    player_id INTEGER NOT NULL,
    rank TEXT NOT NULL DEFAULT 'R1',
    joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    left_at TEXT,

    FOREIGN KEY (alliance_id) REFERENCES alliances(id),
    FOREIGN KEY (player_id) REFERENCES player_profiles(id),

    CHECK (rank IN ('R1', 'R2', 'R3', 'R4', 'R5'))
) STRICT;

CREATE UNIQUE INDEX idx_active_player_membership
ON alliance_memberships(player_id)
WHERE left_at IS NULL;

CREATE UNIQUE INDEX idx_single_alliance_leader
ON alliance_memberships(alliance_id)
WHERE rank = 'R5' AND left_at IS NULL;

CREATE INDEX idx_alliance_active_members
ON alliance_memberships(alliance_id, rank)
WHERE left_at IS NULL;

CREATE TRIGGER check_membership_insert
AFTER INSERT ON alliance_memberships
WHEN NEW.left_at IS NULL
BEGIN
    SELECT CASE
        WHEN (
            SELECT COUNT(*)
            FROM alliance_memberships
            WHERE alliance_id = NEW.alliance_id
            AND left_at IS NULL
        ) > (
            SELECT capacity FROM alliances
            WHERE id = NEW.alliance_id
        )
        THEN RAISE(ABORT, 'Alliance capacity exceeded')
    END;

    SELECT CASE
        WHEN NEW.rank = 'R4' AND (
            SELECT COUNT(*)
            FROM alliance_memberships
            WHERE alliance_id = NEW.alliance_id
            AND rank = 'R4'
            AND left_at IS NULL
        ) > 3
        THEN RAISE(ABORT, 'Maximum three co-leaders allowed')
    END;
END;

CREATE TRIGGER check_membership_update
AFTER UPDATE OF alliance_id, rank, left_at
ON alliance_memberships
WHEN NEW.left_at IS NULL
BEGIN
    SELECT CASE
        WHEN (
            SELECT COUNT(*)
            FROM alliance_memberships
            WHERE alliance_id = NEW.alliance_id
            AND left_at IS NULL
        ) > (
            SELECT capacity FROM alliances
            WHERE id = NEW.alliance_id
        )
        THEN RAISE(ABORT, 'Alliance capacity exceeded')
    END;

    SELECT CASE
        WHEN NEW.rank = 'R4' AND (
            SELECT COUNT(*)
            FROM alliance_memberships
            WHERE alliance_id = NEW.alliance_id
            AND rank = 'R4'
            AND left_at IS NULL
        ) > 3
        THEN RAISE(ABORT, 'Maximum three co-leaders allowed')
    END;
END;

CREATE TRIGGER check_alliance_capacity_update
BEFORE UPDATE OF capacity ON alliances
WHEN NEW.capacity < (
    SELECT COUNT(*) FROM alliance_memberships
    WHERE alliance_id = NEW.id
    AND left_at IS NULL
)
BEGIN
    SELECT RAISE(ABORT, 'Capacity below current member count');
END;
