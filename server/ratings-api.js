'use strict';

const http = require('http');
const path = require('path');
const { URL } = require('url');
const { RatingsStore, isValidRating, MIN_RATING, MAX_RATING } = require('./ratings-store');

const MAX_BATCH_IDS = 100;
const MAX_BODY_BYTES = 1024;
const CLIENT_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;
const ITEM_PATH_PATTERN = /^\/api\/ratings\/(\d{1,12})$/;

function parseItemId(raw) {
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function readClientId(req) {
  const clientId = req.headers['x-client-id'];
  return typeof clientId === 'string' && CLIENT_ID_PATTERN.test(clientId) ? clientId : null;
}

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch (err) {
        reject(new Error('invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function handleBatchGet(store, url, clientId, res) {
  const rawIds = (url.searchParams.get('ids') || '').split(',').filter(Boolean);
  if (!rawIds.length || rawIds.length > MAX_BATCH_IDS) {
    return send(res, 400, { error: `ids must list between 1 and ${MAX_BATCH_IDS} item ids` });
  }
  const ids = rawIds.map(parseItemId);
  if (ids.some(id => id === null)) {
    return send(res, 400, { error: 'ids must be positive integers' });
  }
  const ratings = {};
  ids.forEach(id => ratings[id] = store.getSummary(id, clientId));
  return send(res, 200, { ratings });
}

async function handlePut(store, itemId, clientId, req, res) {
  if (!clientId) {
    return send(res, 400, { error: 'X-Client-Id header is required' });
  }
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return send(res, 400, { error: err.message });
  }
  if (!isValidRating(body.rating)) {
    return send(res, 400, { error: `rating must be an integer between ${MIN_RATING} and ${MAX_RATING}` });
  }
  return send(res, 200, store.setRating(itemId, clientId, body.rating));
}

function createServer(store) {
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const clientId = readClientId(req);

    if (url.pathname === '/api/ratings') {
      if (req.method !== 'GET') {
        return send(res, 405, { error: 'method not allowed' });
      }
      return handleBatchGet(store, url, clientId, res);
    }

    const match = ITEM_PATH_PATTERN.exec(url.pathname);
    const itemId = match ? parseItemId(match[1]) : null;
    if (!itemId) {
      return send(res, 404, { error: 'not found' });
    }
    if (req.method === 'GET') {
      return send(res, 200, store.getSummary(itemId, clientId));
    }
    if (req.method === 'PUT') {
      return handlePut(store, itemId, clientId, req, res).catch(() => send(res, 500, { error: 'internal error' }));
    }
    return send(res, 405, { error: 'method not allowed' });
  });
}

module.exports = { createServer };

if (require.main === module) {
  const port = Number(process.env.RATINGS_PORT) || 3000;
  const dbFile = process.env.RATINGS_DB_FILE || path.join(__dirname, 'data', 'ratings.json');
  createServer(new RatingsStore(dbFile)).listen(port, () => {
    process.stdout.write(`Ratings API listening on http://localhost:${port}/api/ratings (db: ${dbFile})\n`);
  });
}
