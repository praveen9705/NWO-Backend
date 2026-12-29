CREATE TABLE abr_bowling_order (
 player_id INTEGER NOT NULL,
 stadium_id INTEGER NOT NULL,
 mode TEXT NOT NULL CHECK(mode IN ('ATTACK','DEFENCE')),
 over_no INTEGER NOT NULL CHECK(over_no BETWEEN 1 AND 10),
 position INTEGER NOT NULL CHECK(position BETWEEN 7 AND 11),
 PRIMARY KEY(player_id,stadium_id,mode,over_no),
 FOREIGN KEY(player_id,stadium_id,mode,position)
 REFERENCES abr_lineup_slots(player_id,stadium_id,mode,position) ON DELETE CASCADE
) STRICT;
