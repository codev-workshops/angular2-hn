'use strict';

function createRatingsRepository(db) {
  const upsert = db.prepare(
    `INSERT INTO story_ratings (item_id, voter_id, rating) VALUES (?, ?, ?)
     ON CONFLICT (item_id, voter_id)
     DO UPDATE SET rating = excluded.rating,
                   updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
  );

  function getSummaries(itemIds, voterId) {
    const summaries = {};
    if (itemIds.length === 0) {
      return summaries;
    }
    for (const id of itemIds) {
      summaries[id] = { itemId: id, average: null, count: 0, userRating: null };
    }
    const placeholders = itemIds.map(() => '?').join(', ');
    const rows = db
      .prepare(
        `SELECT item_id AS itemId, AVG(rating) AS average, COUNT(*) AS count,
                MAX(CASE WHEN voter_id = ? THEN rating END) AS userRating
           FROM story_ratings
          WHERE item_id IN (${placeholders})
          GROUP BY item_id`
      )
      .all(voterId || null, ...itemIds);
    for (const row of rows) {
      summaries[row.itemId] = {
        itemId: row.itemId,
        average: Math.round(row.average * 100) / 100,
        count: row.count,
        userRating: row.userRating,
      };
    }
    return summaries;
  }

  function getSummary(itemId, voterId) {
    return getSummaries([itemId], voterId)[itemId];
  }

  function rate(itemId, voterId, rating) {
    upsert.run(itemId, voterId, rating);
    return getSummary(itemId, voterId);
  }

  return { getSummaries, getSummary, rate };
}

module.exports = { createRatingsRepository };
