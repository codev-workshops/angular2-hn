'use strict';

const http = require('http');
const path = require('path');
const { URL } = require('url');
const { RatingsStore, validateItemId, validateRating } = require('./ratings-store');

const MAX_BODY_BYTES = 16 * 1024;
const DEFAULT_PORT = 3001;
const DEFAULT_DB_PATH = path.join(__dirname, 'data', 'ratings.json');

function sendJson(res, statusCode, payload, corsOrigin) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Access-Control-Allow-Origin': corsOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let totalBytes = 0;
    const chunks = [];

    req.on('data', chunk => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Request body too large'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(Object.assign(new Error('Invalid JSON body'), { statusCode: 400 }));
      }
    });

    req.on('error', err => reject(err));
  });
}

function createRatingsServer(options) {
  const opts = options || {};
  const dbPath = opts.dbPath || process.env.RATINGS_DB_PATH || DEFAULT_DB_PATH;
  const corsOrigin = opts.corsOrigin || process.env.CORS_ORIGIN || '*';
  const store = new RatingsStore(dbPath);

  const server = http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': corsOrigin,
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      });
      res.end();
      return;
    }

    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname.replace(/\/+$/, '') || '/';

    if (req.method === 'GET' && pathname === '/api/health') {
      sendJson(res, 200, { status: 'ok' }, corsOrigin);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/ratings') {
      const idsParam = parsedUrl.searchParams.get('ids');
      if (idsParam !== null) {
        const ids = idsParam.split(',').map(part => part.trim()).filter(Boolean);
        sendJson(res, 200, { ratings: store.getMany(ids) }, corsOrigin);
        return;
      }
      sendJson(res, 200, { ratings: store.getAll() }, corsOrigin);
      return;
    }

    const itemMatch = pathname.match(/^\/api\/ratings\/([^/]+)$/);
    if (itemMatch) {
      const itemId = validateItemId(itemMatch[1]);
      if (itemId === null) {
        sendJson(res, 400, { error: 'itemId must be a positive integer' }, corsOrigin);
        return;
      }

      if (req.method === 'GET') {
        const record = store.get(itemId);
        if (!record) {
          sendJson(res, 404, { error: 'Rating not found' }, corsOrigin);
          return;
        }
        sendJson(res, 200, record, corsOrigin);
        return;
      }

      if (req.method === 'PUT' || req.method === 'POST') {
        try {
          const body = await readJsonBody(req);
          const rating = validateRating(body.rating);
          if (rating === null) {
            sendJson(res, 400, { error: 'rating must be an integer between 1 and 5' }, corsOrigin);
            return;
          }
          const saved = store.set(itemId, rating);
          sendJson(res, 200, saved, corsOrigin);
        } catch (err) {
          sendJson(res, err.statusCode || 400, { error: err.message }, corsOrigin);
        }
        return;
      }

      if (req.method === 'DELETE') {
        const deleted = store.delete(itemId);
        if (!deleted) {
          sendJson(res, 404, { error: 'Rating not found' }, corsOrigin);
          return;
        }
        sendJson(res, 200, { deleted: true, itemId }, corsOrigin);
        return;
      }

      sendJson(res, 405, { error: 'Method not allowed' }, corsOrigin);
      return;
    }

    sendJson(res, 404, { error: 'Not found' }, corsOrigin);
  });

  return { server, store };
}

if (require.main === module) {
  const port = Number(process.env.PORT) || DEFAULT_PORT;
  const host = process.env.HOST || '0.0.0.0';
  const { server } = createRatingsServer();
  server.listen(port, host, () => {
    console.log(`Ratings API listening on http://${host}:${port}`);
  });
}

module.exports = {
  createRatingsServer
};
