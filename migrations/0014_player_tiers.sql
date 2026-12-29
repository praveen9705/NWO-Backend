CREATE TABLE character_tiers (
 name TEXT PRIMARY KEY, sort_order INTEGER UNIQUE NOT NULL
) STRICT;
INSERT INTO character_tiers VALUES ('Legendary',1),('World Class',2),('Brilliant',3),('Reliable',4);
CREATE TABLE player_lineup_new (
 player_id INTEGER NOT NULL REFERENCES player_profiles(id),
 position INTEGER NOT NULL CHECK(position>0),
 character_id INTEGER NOT NULL REFERENCES game_characters(id),
 tier TEXT REFERENCES character_tiers(name),
 PRIMARY KEY(player_id,position),
 UNIQUE(player_id,character_id,tier)
) STRICT;
INSERT INTO player_lineup_new(player_id,position,character_id)
 SELECT player_id,position,character_id FROM player_lineup;
DROP TABLE player_lineup;
ALTER TABLE player_lineup_new RENAME TO player_lineup;
CREATE UNIQUE INDEX one_unclassified ON player_lineup(player_id,character_id) WHERE tier IS NULL;
