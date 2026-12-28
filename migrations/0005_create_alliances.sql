CREATE TABLE alliances (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    logo_path TEXT NOT NULL,
    capacity INTEGER NOT NULL DEFAULT 30
        CHECK (capacity BETWEEN 1 AND 30),
    display_order INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1
        CHECK (is_active IN (0, 1)),
    registration_open INTEGER NOT NULL DEFAULT 1
        CHECK (registration_open IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;

CREATE INDEX idx_alliances_active
ON alliances(is_active, display_order);
