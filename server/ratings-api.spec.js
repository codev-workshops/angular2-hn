'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const test = require('node:test');
const { createServer } = require('./ratings-api');
const { RatingsStore } = require('./ratings-store');

const CLIENT_A = 'client-aaaaaaaa';
const CLIENT_B = 'client-bbbbbbbb';

function request(port, method, urlPath, { body, clientId } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body));
    const headers = { 'Content-Type': 'application/json' };
    if (clientId) {
      headers['X-Client-Id'] = clientId;
    }
    const req = http.request({ host: '127.0.0.1', port, method, path: urlPath, headers }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(data) }));
    });
    req.on('error', reject);
    if (payload !== undefined) {
      req.write(payload);
    }
    req.end();
  });
}

async function withServer(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ratings-'));
  const dbFile = path.join(dir, 'ratings.json');
  const server = createServer(new RatingsStore(dbFile));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    await fn(server.address().port, dbFile);
  } finally {
    await new Promise(resolve => server.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('unrated item returns an empty summary', () => withServer(async port => {
  const res = await request(port, 'GET', '/api/ratings/42', { clientId: CLIENT_A });
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(res.body, { itemId: 42, average: 0, count: 0, userRating: null });
}));

test('PUT stores a rating and aggregates across clients', () => withServer(async port => {
  let res = await request(port, 'PUT', '/api/ratings/42', { body: { rating: 5 }, clientId: CLIENT_A });
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(res.body, { itemId: 42, average: 5, count: 1, userRating: 5 });

  res = await request(port, 'PUT', '/api/ratings/42', { body: { rating: 2 }, clientId: CLIENT_B });
  assert.deepStrictEqual(res.body, { itemId: 42, average: 3.5, count: 2, userRating: 2 });

  res = await request(port, 'GET', '/api/ratings/42', { clientId: CLIENT_A });
  assert.deepStrictEqual(res.body, { itemId: 42, average: 3.5, count: 2, userRating: 5 });
}));

test('re-rating replaces the client\'s previous rating', () => withServer(async port => {
  await request(port, 'PUT', '/api/ratings/7', { body: { rating: 1 }, clientId: CLIENT_A });
  const res = await request(port, 'PUT', '/api/ratings/7', { body: { rating: 4 }, clientId: CLIENT_A });
  assert.deepStrictEqual(res.body, { itemId: 7, average: 4, count: 1, userRating: 4 });
}));

test('batch GET returns a summary per requested id', () => withServer(async port => {
  await request(port, 'PUT', '/api/ratings/1', { body: { rating: 3 }, clientId: CLIENT_A });
  const res = await request(port, 'GET', '/api/ratings?ids=1,2', { clientId: CLIENT_B });
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(res.body.ratings, {
    1: { itemId: 1, average: 3, count: 1, userRating: null },
    2: { itemId: 2, average: 0, count: 0, userRating: null },
  });
}));

test('ratings persist to the database file across restarts', () => withServer(async (port, dbFile) => {
  await request(port, 'PUT', '/api/ratings/9', { body: { rating: 4 }, clientId: CLIENT_A });
  const reloaded = new RatingsStore(dbFile);
  assert.deepStrictEqual(reloaded.getSummary(9, CLIENT_A), { itemId: 9, average: 4, count: 1, userRating: 4 });
}));

test('invalid input is rejected', () => withServer(async port => {
  for (const rating of [0, 6, 2.5, '3', null]) {
    const res = await request(port, 'PUT', '/api/ratings/1', { body: { rating }, clientId: CLIENT_A });
    assert.strictEqual(res.status, 400, `rating ${JSON.stringify(rating)} should be rejected`);
  }
  assert.strictEqual((await request(port, 'PUT', '/api/ratings/1', { body: { rating: 3 } })).status, 400);
  assert.strictEqual((await request(port, 'PUT', '/api/ratings/1', { body: { rating: 3 }, clientId: 'bad id' })).status, 400);
  assert.strictEqual((await request(port, 'PUT', '/api/ratings/1', { body: '{oops', clientId: CLIENT_A })).status, 400);
  assert.strictEqual((await request(port, 'GET', '/api/ratings?ids=1,abc')).status, 400);
  assert.strictEqual((await request(port, 'GET', '/api/ratings')).status, 400);
  assert.strictEqual((await request(port, 'GET', '/api/ratings/0')).status, 404);
  assert.strictEqual((await request(port, 'DELETE', '/api/ratings/1')).status, 405);
  assert.strictEqual((await request(port, 'GET', '/api/ratings/1', { clientId: CLIENT_A })).body.count, 0);
}));
