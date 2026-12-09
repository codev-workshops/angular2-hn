-- Relational schema for persisting Hacker News item star ratings (1-5 scale).
-- Compatible with SQLite and PostgreSQL.

CREATE TABLE IF NOT EXISTS story_ratings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL,
  user_id VARCHAR(128) NOT NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_story_ratings_item_user UNIQUE (item_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_story_ratings_item_id
  ON story_ratings (item_id);
