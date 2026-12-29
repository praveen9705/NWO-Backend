CREATE TABLE player_pvp (
 player_id INTEGER PRIMARY KEY REFERENCES player_profiles(id) ON DELETE CASCADE,
 slots TEXT NOT NULL CHECK(json_valid(slots) AND json_type(slots)='array' AND json_array_length(slots)=11)
) STRICT;
