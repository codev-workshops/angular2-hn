'use strict';

const fs = require('fs');
const path = require('path');

const DEFAULT_DB_PATH = path.join(__dirname, 'data', 'ratings.json');

function validateStoryId(rawId) {
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new RangeError('storyId must be a positive integer');
  }
  return id;
}

function validateRating(rawRating) {
  const rating = Number(rawRating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new RangeError('rating must be an integer between 1 and 5');
  }
  return rating;
}

class RatingsStore {
  constructor(filePath = process.env.RATINGS_DB_PATH || DEFAULT_DB_PATH) {
    this.filePath = filePath;
    this.ratings = this._load();
  }

  _load() {
    try {
      if (!fs.existsSync(this.filePath)) {
        return {};
      }
      const raw = fs.readFileSync(this.filePath, 'utf8');
      if (!raw.trim()) {
        return {};
      }
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (err) {
      return {};
    }
  }

  _persist() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.ratings, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
  }

  getAll(ids) {
    if (!ids || ids.length === 0) {
      return { ...this.ratings };
    }
    const result = {};
    for (const rawId of ids) {
      const id = validateStoryId(rawId);
      const entry = this.ratings[String(id)];
      if (entry) {
        result[String(id)] = entry;
      }
    }
    return result;
  }

  getByStoryId(rawId) {
    const storyId = validateStoryId(rawId);
    const entry = this.ratings[String(storyId)];
    if (!entry) {
      return { storyId, rating: 0, updatedAt: null };
    }
    return { ...entry };
  }

  setRating(rawId, rawRating) {
    const storyId = validateStoryId(rawId);
    const rating = validateRating(rawRating);
    const entry = {
      storyId,
      rating,
      updatedAt: new Date().toISOString()
    };
    this.ratings[String(storyId)] = entry;
    this._persist();
    return { ...entry };
  }

  deleteRating(rawId) {
    const storyId = validateStoryId(rawId);
    delete this.ratings[String(storyId)];
    this._persist();
    return { storyId, rating: 0, updatedAt: null };
  }
}

module.exports = {
  RatingsStore,
  validateStoryId,
  validateRating
};
