-- TK3 - KO Cozy · esquema para Supabase (PostgreSQL)
-- Opcional: la API crea estas tablas sola al arrancar. Puedes pegarlo en Supabase > SQL Editor.

CREATE TABLE users (
	id SERIAL NOT NULL, 
	username VARCHAR(30) NOT NULL, 
	password_hash VARCHAR(255) NOT NULL, 
	display_name VARCHAR(60) NOT NULL, 
	bio VARCHAR(280) NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);

CREATE UNIQUE INDEX ix_users_username ON users (username);

CREATE TABLE participants (
	id SERIAL NOT NULL, 
	nick VARCHAR(24) NOT NULL, 
	logo VARCHAR(24) NOT NULL, 
	active BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	user_id INTEGER, 
	PRIMARY KEY (id), 
	UNIQUE (user_id), 
	FOREIGN KEY(user_id) REFERENCES users (id)
);

CREATE UNIQUE INDEX ix_participants_nick ON participants (nick);

CREATE TABLE tournaments (
	id SERIAL NOT NULL, 
	name VARCHAR(80) NOT NULL, 
	status VARCHAR(20) NOT NULL, 
	champion_id INTEGER, 
	created_by INTEGER, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	finished_at TIMESTAMP WITHOUT TIME ZONE, 
	PRIMARY KEY (id), 
	FOREIGN KEY(champion_id) REFERENCES participants (id), 
	FOREIGN KEY(created_by) REFERENCES users (id)
);


CREATE TABLE matches (
	id SERIAL NOT NULL, 
	tournament_id INTEGER NOT NULL, 
	round_number INTEGER NOT NULL, 
	position INTEGER NOT NULL, 
	player1_id INTEGER, 
	player2_id INTEGER, 
	winner_id INTEGER, 
	status VARCHAR(12) NOT NULL, 
	is_bye BOOLEAN NOT NULL, 
	minigame VARCHAR(30), 
	score1 INTEGER, 
	score2 INTEGER, 
	played_at TIMESTAMP WITHOUT TIME ZONE, 
	PRIMARY KEY (id), 
	CONSTRAINT uq_match_slot UNIQUE (tournament_id, round_number, position), 
	FOREIGN KEY(tournament_id) REFERENCES tournaments (id), 
	FOREIGN KEY(player1_id) REFERENCES participants (id), 
	FOREIGN KEY(player2_id) REFERENCES participants (id), 
	FOREIGN KEY(winner_id) REFERENCES participants (id)
);

CREATE INDEX ix_matches_tournament_id ON matches (tournament_id);

CREATE TABLE tournament_entries (
	id SERIAL NOT NULL, 
	tournament_id INTEGER NOT NULL, 
	participant_id INTEGER NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT uq_entry UNIQUE (tournament_id, participant_id), 
	FOREIGN KEY(tournament_id) REFERENCES tournaments (id), 
	FOREIGN KEY(participant_id) REFERENCES participants (id)
);

CREATE INDEX ix_tournament_entries_tournament_id ON tournament_entries (tournament_id);
