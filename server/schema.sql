-- Schema for Hacker News item star ratings (1-5 scale, where 5 is highest).
-- Compatible with SQLite and PostgreSQL when migrating from the local JSON store.

CREATE TABLE IF NOT EXISTS story_ratings (
  story_id   BIGINT PRIMARY KEY,
  rating     INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_story_ratings_updated_at
  ON story_ratings (updated_at);
