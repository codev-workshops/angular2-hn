'use strict';

const http = require('http');
const url = require('url');
const { RatingsStore } = require('./ratings-store');

const DEFAULT_PORT = Number(process.env.RATINGS_API_PORT || process.env.PORT || 3001);

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1024 * 64) {
        reject(new Error('Request body too large'));
      }
    });
    req.on('end', () => {
      if (!body.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        reject(new SyntaxError('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function createRatingsServer(options = {}) {
  const store = options.store || new RatingsStore(options.dbPath);

  return http.createServer(async (req, res) => {
    const parsedUrl = url.parse(req.url, true);
    const pathname = parsedUrl.pathname || '/';
    const method = (req.method || 'GET').toUpperCase();

    if (method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      });
      res.end();
      return;
    }

    if (method === 'GET' && pathname === '/api/health') {
      sendJson(res, 200, { status: 'ok' });
      return;
    }

    if (method === 'GET' && (pathname === '/api/ratings' || pathname === '/api/ratings/')) {
      try {
        const idsParam = parsedUrl.query.ids;
        let ids = null;
        if (typeof idsParam === 'string' && idsParam.trim().length > 0) {
          ids = idsParam.split(',').map(part => part.trim()).filter(Boolean);
        }
        const ratings = store.getAll(ids);
        sendJson(res, 200, { ratings });
      } catch (err) {
        sendJson(res, 400, { error: err.message });
      }
      return;
    }

    const itemMatch = pathname.match(/^\/api\/ratings\/([^/]+)\/?$/);
    if (itemMatch) {
      const rawStoryId = decodeURIComponent(itemMatch[1]);

      if (method === 'GET') {
        try {
          const entry = store.getByStoryId(rawStoryId);
          sendJson(res, 200, entry);
        } catch (err) {
          sendJson(res, 400, { error: err.message });
        }
        return;
      }

      if (method === 'PUT' || method === 'POST') {
        try {
          const payload = await readJsonBody(req);
          const entry = store.setRating(rawStoryId, payload.rating);
          sendJson(res, 200, entry);
        } catch (err) {
          sendJson(res, 400, { error: err.message });
        }
        return;
      }

      if (method === 'DELETE') {
        try {
          const entry = store.deleteRating(rawStoryId);
          sendJson(res, 200, entry);
        } catch (err) {
          sendJson(res, 400, { error: err.message });
        }
        return;
      }

      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  });
}

if (require.main === module) {
  const server = createRatingsServer();
  server.listen(DEFAULT_PORT, '0.0.0.0', () => {
    console.log(`Ratings API listening on http://0.0.0.0:${DEFAULT_PORT}`);
  });
}

module.exports = {
  createRatingsServer
};
