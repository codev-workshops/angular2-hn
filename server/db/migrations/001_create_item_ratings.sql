CREATE TABLE IF NOT EXISTS item_ratings (
  item_id BIGINT NOT NULL CHECK (item_id > 0),
  client_id VARCHAR(64) NOT NULL,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (item_id, client_id)
);
