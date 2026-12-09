'use strict';

const fs = require('fs');
const path = require('path');

const DEFAULT_DB_PATH = path.join(__dirname, 'data', 'ratings.json');

class RatingsStore {
  constructor(dbPath = process.env.RATINGS_DB_PATH || DEFAULT_DB_PATH) {
    this.dbPath = dbPath;
    this.data = this._load();
  }

  _load() {
    try {
      if (fs.existsSync(this.dbPath)) {
        const raw = fs.readFileSync(this.dbPath, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && parsed.items && typeof parsed.items === 'object') {
          return parsed;
        }
      }
    } catch (err) {
      // Fall back to empty store if file does not exist or is unreadable.
    }
    return { items: {} };
  }

  _persist() {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${this.dbPath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2) + '\n', 'utf8');
    fs.renameSync(tmpPath, this.dbPath);
  }

  _summarize(itemId, userId) {
    const key = String(itemId);
    const entries = this.data.items[key] || {};
    const userIds = Object.keys(entries);
    const count = userIds.length;
    let sum = 0;
    for (let i = 0; i < userIds.length; i++) {
      sum += entries[userIds[i]].rating;
    }
    const average = count > 0 ? Math.round((sum / count) * 10) / 10 : 0;
    const userEntry = userId && entries[userId] ? entries[userId] : null;
    return {
      itemId: Number(itemId),
      average,
      count,
      userRating: userEntry ? userEntry.rating : null
    };
  }

  getRating(itemId, userId) {
    return this._summarize(itemId, userId);
  }

  getRatings(itemIds, userId) {
    const result = {};
    const ids = Array.isArray(itemIds) && itemIds.length > 0
      ? itemIds
      : Object.keys(this.data.items).map(Number);

    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (Number.isInteger(id) && id > 0) {
        result[String(id)] = this._summarize(id, userId);
      }
    }
    return result;
  }

  setRating(itemId, userId, rating) {
    const key = String(itemId);
    const now = new Date().toISOString();
    if (!this.data.items[key]) {
      this.data.items[key] = {};
    }
    const existing = this.data.items[key][userId];
    this.data.items[key][userId] = {
      rating,
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now
    };
    this._persist();
    return this._summarize(itemId, userId);
  }

  deleteRating(itemId, userId) {
    const key = String(itemId);
    if (this.data.items[key] && this.data.items[key][userId]) {
      delete this.data.items[key][userId];
      if (Object.keys(this.data.items[key]).length === 0) {
        delete this.data.items[key];
      }
      this._persist();
    }
    return this._summarize(itemId, userId);
  }
}

module.exports = { RatingsStore, DEFAULT_DB_PATH };
