CREATE TABLE player_updates (
  id INTEGER PRIMARY KEY,
  alliance_id INTEGER NOT NULL REFERENCES alliances(id),
  kind TEXT NOT NULL CHECK(kind IN ('event','abr')),
  title TEXT NOT NULL CHECK(length(trim(title)) > 0),
  body TEXT NOT NULL,
  starts_at INTEGER NOT NULL,
  ends_at INTEGER,
  CHECK(kind <> 'event' OR ends_at IS NOT NULL),
  CHECK(ends_at IS NULL OR starts_at < ends_at)
) STRICT;
CREATE INDEX idx_player_updates ON player_updates(alliance_id,kind,starts_at);
