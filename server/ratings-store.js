'use strict';

const fs = require('fs');
const path = require('path');

const MIN_RATING = 1;
const MAX_RATING = 5;

function isValidRating(value) {
  return Number.isInteger(value) && value >= MIN_RATING && value <= MAX_RATING;
}

// File-backed store. Schema (one document, keyed by HN item id then client id):
// { "ratings": { "<itemId>": { "<clientId>": { "rating": 1-5, "updatedAt": ISO-8601 } } } }
class RatingsStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.data = { ratings: {} };
    this.load();
  }

  load() {
    if (!fs.existsSync(this.filePath)) {
      return;
    }
    const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
    this.data = { ratings: parsed.ratings || {} };
  }

  persist() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2));
    fs.renameSync(tmpPath, this.filePath);
  }

  getSummary(itemId, clientId) {
    const votes = this.data.ratings[itemId] || {};
    const values = Object.keys(votes).map(key => votes[key].rating);
    const count = values.length;
    const average = count ? Math.round((values.reduce((sum, v) => sum + v, 0) / count) * 100) / 100 : 0;
    const own = clientId && votes[clientId] ? votes[clientId].rating : null;
    return { itemId, average, count, userRating: own };
  }

  setRating(itemId, clientId, rating) {
    if (!isValidRating(rating)) {
      throw new RangeError(`rating must be an integer between ${MIN_RATING} and ${MAX_RATING}`);
    }
    const votes = this.data.ratings[itemId] || {};
    votes[clientId] = { rating, updatedAt: new Date().toISOString() };
    this.data.ratings[itemId] = votes;
    this.persist();
    return this.getSummary(itemId, clientId);
  }
}

module.exports = { RatingsStore, isValidRating, MIN_RATING, MAX_RATING };
