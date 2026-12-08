'use strict';

const MAX_ITEMS_PER_REQUEST = 100;
const MAX_BODY_BYTES = 1024;
const VOTER_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;
const ITEM_PATH_PATTERN = /^\/api\/ratings\/(\d+)$/;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function parseItemId(value) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new HttpError(400, `Invalid item id: ${value}`);
  }
  return id;
}

function parseItemIds(raw) {
  if (!raw) {
    throw new HttpError(400, 'Query parameter "ids" is required');
  }
  const ids = [...new Set(raw.split(',').map(value => parseItemId(value.trim())))];
  if (ids.length > MAX_ITEMS_PER_REQUEST) {
    throw new HttpError(400, `At most ${MAX_ITEMS_PER_REQUEST} ids per request`);
  }
  return ids;
}

function parseRating(value) {
  if (!Number.isInteger(value) || value < 1 || value > 5) {
    throw new HttpError(400, 'Rating must be an integer from 1 to 5');
  }
  return value;
}

function readVoterId(req, required) {
  const voterId = req.headers['x-voter-id'];
  if (!voterId) {
    if (required) {
      throw new HttpError(400, 'Header "X-Voter-Id" is required');
    }
    return null;
  }
  if (!VOTER_ID_PATTERN.test(voterId)) {
    throw new HttpError(400, 'Invalid X-Voter-Id header');
  }
  return voterId;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new HttpError(413, 'Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(new HttpError(400, 'Request body must be valid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, body, headers) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(body === undefined ? undefined : JSON.stringify(body));
}

function createApp(store, options = {}) {
  const corsOrigin = options.corsOrigin || 'http://localhost:4200';
  const corsHeaders = {
    'Access-Control-Allow-Origin': corsOrigin,
    'Access-Control-Allow-Methods': 'GET, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Voter-Id',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };

  async function route(req) {
    const url = new URL(req.url, 'http://localhost');

    if (url.pathname === '/api/ratings' && req.method === 'GET') {
      const ids = parseItemIds(url.searchParams.get('ids'));
      return [200, { ratings: store.getSummaries(ids, readVoterId(req, false)) }];
    }

    const match = ITEM_PATH_PATTERN.exec(url.pathname);
    if (match) {
      const itemId = parseItemId(match[1]);
      if (req.method === 'GET') {
        return [200, store.getSummary(itemId, readVoterId(req, false))];
      }
      if (req.method === 'PUT') {
        const voterId = readVoterId(req, true);
        const body = await readJsonBody(req);
        return [200, store.rate(itemId, voterId, parseRating(body.rating))];
      }
      if (req.method === 'DELETE') {
        return [200, store.clear(itemId, readVoterId(req, true))];
      }
      throw new HttpError(405, 'Method not allowed');
    }

    if (url.pathname === '/api/health' && req.method === 'GET') {
      return [200, { status: 'ok' }];
    }
    throw new HttpError(404, 'Not found');
  }

  return async function handler(req, res) {
    if (req.method === 'OPTIONS') {
      sendJson(res, 204, undefined, corsHeaders);
      return;
    }
    try {
      const [status, body] = await route(req);
      sendJson(res, status, body, corsHeaders);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : 500;
      const message = err instanceof HttpError ? err.message : 'Internal server error';
      if (status === 500) {
        console.error(err);
      }
      sendJson(res, status, { error: { message } }, corsHeaders);
    }
  };
}

module.exports = { createApp };
