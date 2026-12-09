'use strict';

const http = require('http');
const url = require('url');
const { RatingsStore } = require('./ratings-store');

const MAX_BODY_BYTES = 8 * 1024;
const MIN_RATING = 1;
const MAX_RATING = 5;
const MAX_USER_ID_LENGTH = 128;

function sendJson(res, statusCode, payload, corsOrigin) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Access-Control-Allow-Origin': corsOrigin,
    'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Client-Id'
  });
  res.end(body);
}

function parsePositiveInt(value) {
  if (!/^\d+$/.test(String(value))) {
    return null;
  }
  const num = Number(value);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

function sanitizeUserId(raw) {
  if (typeof raw !== 'string') {
    return 'anonymous';
  }
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_USER_ID_LENGTH) {
    return 'anonymous';
  }
  return trimmed;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let totalBytes = 0;
    const chunks = [];
    req.on('data', chunk => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject({ statusCode: 413, message: 'Request body too large' });
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        resolve(parsed);
      } catch (err) {
        reject({ statusCode: 400, message: 'Invalid JSON payload' });
      }
    });
    req.on('error', () => {
      reject({ statusCode: 400, message: 'Failed to read request body' });
    });
  });
}

function createServer(options = {}) {
  const store = options.store || new RatingsStore();
  const corsOrigin = options.corsOrigin || process.env.CORS_ORIGIN || '*';

  return http.createServer(async (req, res) => {
    const parsedUrl = url.parse(req.url, true);
    const pathname = parsedUrl.pathname.replace(/\/+$/, '') || '/';
    const method = (req.method || 'GET').toUpperCase();

    if (method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': corsOrigin,
        'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-Client-Id'
      });
      res.end();
      return;
    }

    if (pathname === '/api/health' && method === 'GET') {
      sendJson(res, 200, { status: 'ok' }, corsOrigin);
      return;
    }

    const headerUserId = req.headers['x-client-id'];
    const queryUserId = parsedUrl.query.userId;

    if (pathname === '/api/ratings') {
      if (method !== 'GET') {
        sendJson(res, 405, { error: 'Method not allowed' }, corsOrigin);
        return;
      }
      const userId = sanitizeUserId(headerUserId || queryUserId);
      let itemIds = [];
      if (parsedUrl.query.itemIds) {
        const rawIds = String(parsedUrl.query.itemIds).split(',').filter(Boolean);
        for (let i = 0; i < rawIds.length; i++) {
          const id = parsePositiveInt(rawIds[i].trim());
          if (id === null) {
            sendJson(res, 400, { error: 'itemIds must be a comma-separated list of positive integers' }, corsOrigin);
            return;
          }
          itemIds.push(id);
        }
      }
      const ratings = store.getRatings(itemIds, userId);
      sendJson(res, 200, { ratings }, corsOrigin);
      return;
    }

    const itemMatch = pathname.match(/^\/api\/ratings\/([^/]+)$/);
    if (itemMatch) {
      const itemId = parsePositiveInt(itemMatch[1]);
      if (itemId === null) {
        sendJson(res, 400, { error: 'itemId must be a positive integer' }, corsOrigin);
        return;
      }

      if (method === 'GET') {
        const userId = sanitizeUserId(headerUserId || queryUserId);
        sendJson(res, 200, store.getRating(itemId, userId), corsOrigin);
        return;
      }

      if (method === 'PUT' || method === 'POST') {
        let body;
        try {
          body = await readJsonBody(req);
        } catch (err) {
          sendJson(res, err.statusCode || 400, { error: err.message || 'Bad request' }, corsOrigin);
          return;
        }

        const rating = body && body.rating;
        if (typeof rating !== 'number' || !Number.isInteger(rating) || rating < MIN_RATING || rating > MAX_RATING) {
          sendJson(res, 400, { error: 'rating must be an integer between 1 and 5' }, corsOrigin);
          return;
        }

        const userId = sanitizeUserId((body && body.userId) || headerUserId || queryUserId);
        const summary = store.setRating(itemId, userId, rating);
        sendJson(res, 200, summary, corsOrigin);
        return;
      }

      if (method === 'DELETE') {
        const userId = sanitizeUserId(headerUserId || queryUserId);
        const summary = store.deleteRating(itemId, userId);
        sendJson(res, 200, summary, corsOrigin);
        return;
      }

      sendJson(res, 405, { error: 'Method not allowed' }, corsOrigin);
      return;
    }

    sendJson(res, 404, { error: 'Not found' }, corsOrigin);
  });
}

if (require.main === module) {
  const port = Number(process.env.RATINGS_API_PORT || 3001);
  const host = process.env.RATINGS_API_HOST || '127.0.0.1';
  const server = createServer();
  server.listen(port, host, () => {
    process.stdout.write(`Ratings API listening on http://${host}:${port}\n`);
  });
}

module.exports = { createServer };
