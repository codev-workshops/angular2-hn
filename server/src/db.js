'use strict';

const { DatabaseSync } = require('node:sqlite');

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS ratings (
    item_id    INTEGER NOT NULL CHECK (item_id > 0),
    voter_id   TEXT    NOT NULL,
    rating     INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (item_id, voter_id)
  );
`;

function openDatabase(path) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec(SCHEMA);
  return createRatingStore(db);
}

function createRatingStore(db) {
  const upsert = db.prepare(`
    INSERT INTO ratings (item_id, voter_id, rating) VALUES (?, ?, ?)
    ON CONFLICT (item_id, voter_id)
    DO UPDATE SET rating = excluded.rating, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  `);
  const remove = db.prepare('DELETE FROM ratings WHERE item_id = ? AND voter_id = ?');

  function getSummaries(itemIds, voterId) {
    if (itemIds.length === 0) {
      return [];
    }
    const placeholders = itemIds.map(() => '?').join(', ');
    const aggregates = db.prepare(`
      SELECT item_id, AVG(rating) AS average, COUNT(*) AS count
      FROM ratings WHERE item_id IN (${placeholders}) GROUP BY item_id
    `).all(...itemIds);
    const own = voterId
      ? db.prepare(`SELECT item_id, rating FROM ratings WHERE voter_id = ? AND item_id IN (${placeholders})`)
        .all(voterId, ...itemIds)
      : [];

    const byItem = new Map(aggregates.map(row => [row.item_id, row]));
    const ownByItem = new Map(own.map(row => [row.item_id, row.rating]));
    return itemIds.map(itemId => {
      const row = byItem.get(itemId);
      return {
        itemId,
        average: row ? Math.round(row.average * 10) / 10 : 0,
        count: row ? row.count : 0,
        userRating: ownByItem.has(itemId) ? ownByItem.get(itemId) : null,
      };
    });
  }

  return {
    getSummaries,
    getSummary(itemId, voterId) {
      return getSummaries([itemId], voterId)[0];
    },
    rate(itemId, voterId, rating) {
      upsert.run(itemId, voterId, rating);
      return getSummaries([itemId], voterId)[0];
    },
    clear(itemId, voterId) {
      remove.run(itemId, voterId);
      return getSummaries([itemId], voterId)[0];
    },
    close() {
      db.close();
    },
  };
}

module.exports = { openDatabase };
