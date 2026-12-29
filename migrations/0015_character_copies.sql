CREATE TABLE lineup_copies (
 player_id INTEGER NOT NULL REFERENCES player_profiles(id),
 position INTEGER NOT NULL CHECK(position>0),
 character_id INTEGER NOT NULL REFERENCES game_characters(id),
 tier TEXT REFERENCES character_tiers(name),
 PRIMARY KEY(player_id,position)
) STRICT;
INSERT INTO lineup_copies(player_id,position,character_id,tier)
 SELECT player_id,position,character_id,tier FROM player_lineup;
DROP TABLE player_lineup;
ALTER TABLE lineup_copies RENAME TO player_lineup;
