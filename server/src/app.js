const express = require('express');

const MAX_BATCH_SIZE = 100;
const MIN_RATING = 1;
const MAX_RATING = 5;
const CLIENT_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;

class ValidationError extends Error {}

function parseItemId(value) {
  if (!/^[1-9][0-9]{0,15}$/.test(String(value))) {
    throw new ValidationError(`Invalid item id: ${value}`);
  }
  return Number(value);
}

function parseItemIds(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ValidationError('Query parameter "ids" is required');
  }
  const ids = [...new Set(value.split(',').map(id => parseItemId(id.trim())))];
  if (ids.length > MAX_BATCH_SIZE) {
    throw new ValidationError(`At most ${MAX_BATCH_SIZE} ids can be requested at once`);
  }
  return ids;
}

function parseClientId(req, required) {
  const clientId = req.get('X-Client-Id');
  if (clientId === undefined) {
    if (required) {
      throw new ValidationError('Header "X-Client-Id" is required');
    }
    return null;
  }
  if (!CLIENT_ID_PATTERN.test(clientId)) {
    throw new ValidationError('Invalid "X-Client-Id" header');
  }
  return clientId;
}

function parseRating(body) {
  const rating = body ? body.rating : undefined;
  if (!Number.isInteger(rating) || rating < MIN_RATING || rating > MAX_RATING) {
    throw new ValidationError(`"rating" must be an integer from ${MIN_RATING} to ${MAX_RATING}`);
  }
  return rating;
}

function createApp({ repository, corsOrigin }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1kb' }));

  app.use((req, res, next) => {
    if (corsOrigin) {
      res.set('Access-Control-Allow-Origin', corsOrigin);
      res.set('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS');
      res.set('Access-Control-Allow-Headers', 'Content-Type, X-Client-Id');
      res.set('Vary', 'Origin');
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  app.get('/health', (req, res) => res.json({ status: 'ok' }));

  app.get('/api/ratings', async (req, res) => {
    const itemIds = parseItemIds(req.query.ids);
    const clientId = parseClientId(req, false);
    const summaries = await repository.getSummaries(itemIds, clientId);
    const ratings = {};
    summaries.forEach(summary => (ratings[summary.itemId] = summary));
    res.json({ ratings });
  });

  app.get('/api/ratings/:itemId', async (req, res) => {
    const itemId = parseItemId(req.params.itemId);
    const clientId = parseClientId(req, false);
    const [summary] = await repository.getSummaries([itemId], clientId);
    res.json(summary);
  });

  app.put('/api/ratings/:itemId', async (req, res) => {
    const itemId = parseItemId(req.params.itemId);
    const clientId = parseClientId(req, true);
    const rating = parseRating(req.body);
    res.json(await repository.saveRating(itemId, clientId, rating));
  });

  app.use((req, res) => res.status(404).json({ error: 'Not found' }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof ValidationError) {
      return res.status(400).json({ error: err.message });
    }
    if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
      return res.status(err.status).json({ error: 'Invalid request body' });
    }
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

module.exports = { createApp, MAX_BATCH_SIZE };
