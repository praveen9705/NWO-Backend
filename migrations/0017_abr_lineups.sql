CREATE TABLE abr_stadiums (
 id INTEGER PRIMARY KEY,
 name TEXT NOT NULL UNIQUE CHECK(length(trim(name))>0),
 active INTEGER NOT NULL DEFAULT 0 CHECK(active IN (0,1))
) STRICT;
CREATE UNIQUE INDEX abr_current_stadium ON abr_stadiums(active) WHERE active=1;
INSERT INTO abr_stadiums(name,active) VALUES ('Hyderabad',1);
CREATE TABLE abr_lineup_slots (
 player_id INTEGER NOT NULL REFERENCES player_profiles(id) ON DELETE CASCADE,
 stadium_id INTEGER NOT NULL REFERENCES abr_stadiums(id),
 mode TEXT NOT NULL CHECK(mode IN ('ATTACK','DEFENCE')),
 position INTEGER NOT NULL CHECK(position BETWEEN 1 AND 11),
 character_id INTEGER NOT NULL REFERENCES game_characters(id),
 tier TEXT NOT NULL REFERENCES character_tiers(name),
 PRIMARY KEY(player_id,stadium_id,mode,position)
) STRICT;
