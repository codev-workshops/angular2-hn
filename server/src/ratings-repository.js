function toSummary(itemId, row) {
  return {
    itemId,
    average: row ? Number(row.average) : null,
    count: row ? Number(row.count) : 0,
    userRating: row && row.user_rating !== null ? Number(row.user_rating) : null,
  };
}

function createPgRatingsRepository(pool) {
  async function getSummaries(itemIds, clientId) {
    const { rows } = await pool.query(
      `SELECT item_id,
              ROUND(AVG(rating), 2) AS average,
              COUNT(*) AS count,
              MAX(rating) FILTER (WHERE client_id = $2) AS user_rating
         FROM item_ratings
        WHERE item_id = ANY($1::bigint[])
        GROUP BY item_id`,
      [itemIds, clientId]
    );
    const byId = new Map(rows.map(row => [Number(row.item_id), row]));
    return itemIds.map(itemId => toSummary(itemId, byId.get(itemId)));
  }

  async function saveRating(itemId, clientId, rating) {
    await pool.query(
      `INSERT INTO item_ratings (item_id, client_id, rating)
       VALUES ($1, $2, $3)
       ON CONFLICT (item_id, client_id)
       DO UPDATE SET rating = EXCLUDED.rating, updated_at = now()`,
      [itemId, clientId, rating]
    );
    const [summary] = await getSummaries([itemId], clientId);
    return summary;
  }

  return { getSummaries, saveRating };
}

module.exports = { createPgRatingsRepository };
