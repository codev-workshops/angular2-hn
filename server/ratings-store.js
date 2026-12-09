'use strict';

const fs = require('fs');
const path = require('path');

const MIN_RATING = 1;
const MAX_RATING = 5;

function validateItemId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    return null;
  }
  return id;
}

function validateRating(rawRating) {
  const rating = Number(rawRating);
  if (!Number.isInteger(rating) || rating < MIN_RATING || rating > MAX_RATING) {
    return null;
  }
  return rating;
}

class RatingsStore {
  constructor(dbPath) {
    this.dbPath = dbPath;
    this.ratings = {};
    this._load();
  }

  _load() {
    if (!fs.existsSync(this.dbPath)) {
      this.ratings = {};
      return;
    }

    try {
      const raw = fs.readFileSync(this.dbPath, 'utf8');
      const parsed = raw.trim() ? JSON.parse(raw) : {};
      this.ratings = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (err) {
      this.ratings = {};
    }
  }

  _persist() {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${this.dbPath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.ratings, null, 2) + '\n', 'utf8');
    fs.renameSync(tmpPath, this.dbPath);
  }

  getAll() {
    const copy = {};
    Object.keys(this.ratings).forEach(key => {
      copy[key] = Object.assign({}, this.ratings[key]);
    });
    return copy;
  }

  getMany(ids) {
    const result = {};
    ids.forEach(rawId => {
      const id = validateItemId(rawId);
      if (id !== null && this.ratings[String(id)]) {
        result[String(id)] = Object.assign({}, this.ratings[String(id)]);
      }
    });
    return result;
  }

  get(itemId) {
    const id = validateItemId(itemId);
    if (id === null) {
      return null;
    }
    const record = this.ratings[String(id)];
    return record ? Object.assign({}, record) : null;
  }

  set(itemId, rating) {
    const id = validateItemId(itemId);
    if (id === null) {
      throw new Error('itemId must be a positive integer');
    }
    const validRating = validateRating(rating);
    if (validRating === null) {
      throw new Error(`rating must be an integer between ${MIN_RATING} and ${MAX_RATING}`);
    }

    const record = {
      itemId: id,
      rating: validRating,
      updatedAt: new Date().toISOString()
    };
    this.ratings[String(id)] = record;
    this._persist();
    return Object.assign({}, record);
  }

  delete(itemId) {
    const id = validateItemId(itemId);
    if (id === null || !this.ratings[String(id)]) {
      return false;
    }
    delete this.ratings[String(id)];
    this._persist();
    return true;
  }
}

module.exports = {
  MIN_RATING,
  MAX_RATING,
  RatingsStore,
  validateItemId,
  validateRating
};
