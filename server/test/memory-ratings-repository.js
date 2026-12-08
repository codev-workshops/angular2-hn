function createMemoryRatingsRepository() {
  const ratings = new Map();

  async function getSummaries(itemIds, clientId) {
    return itemIds.map(itemId => {
      const byClient = ratings.get(itemId) || new Map();
      const values = [...byClient.values()];
      const total = values.reduce((sum, value) => sum + value, 0);
      return {
        itemId,
        average: values.length ? Math.round((total / values.length) * 100) / 100 : null,
        count: values.length,
        userRating: clientId && byClient.has(clientId) ? byClient.get(clientId) : null,
      };
    });
  }

  async function saveRating(itemId, clientId, rating) {
    if (!ratings.has(itemId)) {
      ratings.set(itemId, new Map());
    }
    ratings.get(itemId).set(clientId, rating);
    const [summary] = await getSummaries([itemId], clientId);
    return summary;
  }

  return { getSummaries, saveRating };
}

module.exports = { createMemoryRatingsRepository };
