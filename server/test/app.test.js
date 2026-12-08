const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { createApp, MAX_BATCH_SIZE } = require('../src/app');
const { createMemoryRatingsRepository } = require('./memory-ratings-repository');

const CLIENT_A = 'client-aaaaaaaa';
const CLIENT_B = 'client-bbbbbbbb';

describe('ratings API', () => {
  let server;
  let baseUrl;

  before(async () => {
    const app = createApp({ repository: createMemoryRatingsRepository(), corsOrigin: 'http://localhost:4200' });
    await new Promise(resolve => {
      server = app.listen(0, resolve);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(() => new Promise(resolve => server.close(resolve)));

  function rate(itemId, rating, clientId = CLIENT_A) {
    return fetch(`${baseUrl}/api/ratings/${itemId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Client-Id': clientId },
      body: JSON.stringify({ rating }),
    });
  }

  test('GET /health responds ok', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: 'ok' });
  });

  test('returns an empty summary for an unrated item', async () => {
    const res = await fetch(`${baseUrl}/api/ratings/1`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { itemId: 1, average: null, count: 0, userRating: null });
  });

  test('PUT stores a rating and returns the updated summary', async () => {
    const res = await rate(10, 4);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { itemId: 10, average: 4, count: 1, userRating: 4 });
  });

  test('a second PUT from the same client replaces its rating', async () => {
    await rate(20, 2);
    const res = await rate(20, 5);
    assert.deepEqual(await res.json(), { itemId: 20, average: 5, count: 1, userRating: 5 });
  });

  test('averages ratings across clients and reports the caller rating', async () => {
    await rate(30, 5, CLIENT_A);
    await rate(30, 2, CLIENT_B);
    const res = await fetch(`${baseUrl}/api/ratings/30`, { headers: { 'X-Client-Id': CLIENT_B } });
    assert.deepEqual(await res.json(), { itemId: 30, average: 3.5, count: 2, userRating: 2 });
  });

  test('GET /api/ratings returns summaries for every requested id', async () => {
    await rate(40, 3);
    const res = await fetch(`${baseUrl}/api/ratings?ids=40,41,40`, { headers: { 'X-Client-Id': CLIENT_A } });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      ratings: {
        40: { itemId: 40, average: 3, count: 1, userRating: 3 },
        41: { itemId: 41, average: null, count: 0, userRating: null },
      },
    });
  });

  test('rejects ratings outside 1-5 or non-integer ratings', async () => {
    for (const rating of [0, 6, 2.5, '3', null]) {
      const res = await rate(50, rating);
      assert.equal(res.status, 400, `rating ${rating} should be rejected`);
    }
  });

  test('rejects a PUT without a client id', async () => {
    const res = await fetch(`${baseUrl}/api/ratings/60`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating: 3 }),
    });
    assert.equal(res.status, 400);
  });

  test('rejects a malformed client id', async () => {
    const res = await rate(60, 3, 'bad id!');
    assert.equal(res.status, 400);
  });

  test('rejects invalid item ids', async () => {
    for (const path of ['/api/ratings/abc', '/api/ratings/0', '/api/ratings/-1', '/api/ratings?ids=1,x', '/api/ratings']) {
      const res = await fetch(`${baseUrl}${path}`);
      assert.equal(res.status, 400, `${path} should be rejected`);
    }
  });

  test('rejects batches larger than the limit', async () => {
    const ids = Array.from({ length: MAX_BATCH_SIZE + 1 }, (_, i) => i + 1).join(',');
    const res = await fetch(`${baseUrl}/api/ratings?ids=${ids}`);
    assert.equal(res.status, 400);
  });

  test('rejects malformed JSON bodies', async () => {
    const res = await fetch(`${baseUrl}/api/ratings/70`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Client-Id': CLIENT_A },
      body: '{not json',
    });
    assert.equal(res.status, 400);
  });

  test('answers CORS preflight requests for the configured origin', async () => {
    const res = await fetch(`${baseUrl}/api/ratings/1`, { method: 'OPTIONS' });
    assert.equal(res.status, 204);
    assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:4200');
    assert.match(res.headers.get('access-control-allow-headers'), /X-Client-Id/);
  });

  test('returns 404 for unknown routes', async () => {
    const res = await fetch(`${baseUrl}/api/unknown`);
    assert.equal(res.status, 404);
  });
});
