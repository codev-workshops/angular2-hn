'use strict';

const MAX_IDS_PER_REQUEST = 100;
const MAX_BODY_BYTES = 1024;
const VOTER_ID_PATTERN = /^[A-Za-z0-9-]{16,64}$/;
const RATING_PATH = /^\/api\/ratings\/([^/]+)$/;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function parseItemId(value) {
  if (!/^[1-9][0-9]{0,15}$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new HttpError(400, `Invalid item id: ${value}`);
  }
  return Number(value);
}

function parseItemIds(value) {
  if (!value) {
    throw new HttpError(400, 'Query parameter "ids" is required');
  }
  const ids = [...new Set(value.split(',').map((id) => parseItemId(id.trim())))];
  if (ids.length > MAX_IDS_PER_REQUEST) {
    throw new HttpError(400, `At most ${MAX_IDS_PER_REQUEST} ids per request`);
  }
  return ids;
}

function readVoterId(req, required) {
  const voterId = req.headers['x-voter-id'];
  if (voterId === undefined || voterId === '') {
    if (required) {
      throw new HttpError(400, 'Header "X-Voter-Id" is required');
    }
    return null;
  }
  if (!VOTER_ID_PATTERN.test(voterId)) {
    throw new HttpError(400, 'Header "X-Voter-Id" must be 16-64 letters, digits or dashes');
  }
  return voterId;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size <= MAX_BODY_BYTES) {
        chunks.push(chunk);
      }
    });
    req.on('end', () => {
      if (size > MAX_BODY_BYTES) {
        reject(new HttpError(413, 'Request body too large'));
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (err) {
        reject(new HttpError(400, 'Request body must be valid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function parseRating(body) {
  const rating = body && body.rating;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new HttpError(400, '"rating" must be an integer from 1 to 5');
  }
  return rating;
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(payload));
}

function createApp(repository) {
  async function route(req, res) {
    const url = new URL(req.url, 'http://localhost');

    if (url.pathname === '/api/health' && req.method === 'GET') {
      return sendJson(res, 200, { status: 'ok' });
    }

    if (url.pathname === '/api/ratings') {
      if (req.method !== 'GET') {
        throw new HttpError(405, 'Method not allowed');
      }
      const ids = parseItemIds(url.searchParams.get('ids'));
      return sendJson(res, 200, { ratings: repository.getSummaries(ids, readVoterId(req, false)) });
    }

    const match = RATING_PATH.exec(url.pathname);
    if (match) {
      const itemId = parseItemId(match[1]);
      if (req.method === 'GET') {
        return sendJson(res, 200, repository.getSummary(itemId, readVoterId(req, false)));
      }
      if (req.method === 'PUT') {
        const voterId = readVoterId(req, true);
        const rating = parseRating(await readJsonBody(req));
        return sendJson(res, 200, repository.rate(itemId, voterId, rating));
      }
      throw new HttpError(405, 'Method not allowed');
    }

    throw new HttpError(404, 'Not found');
  }

  return (req, res) => {
    route(req, res).catch((err) => {
      if (err instanceof HttpError) {
        sendJson(res, err.status, { error: err.message });
      } else {
        console.error(err);
        sendJson(res, 500, { error: 'Internal server error' });
      }
    });
  };
}

module.exports = { createApp };
