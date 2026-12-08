'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const { after, before, beforeEach, describe, it } = require('node:test');

const { createApp } = require('../src/app');
const { openDatabase } = require('../src/db');
const { createRatingsRepository } = require('../src/ratings-repository');

const ALICE = 'alice-0000000000000001';
const BOB = 'bob-00000000000000002';

describe('ratings API', () => {
  let db;
  let server;
  let baseUrl;

  async function request(method, path, { voterId, body, rawBody } = {}) {
    const headers = {};
    if (voterId) {
      headers['X-Voter-Id'] = voterId;
    }
    if (body !== undefined || rawBody !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json() };
  }

  before(async () => {
    db = openDatabase(':memory:');
    server = http.createServer(createApp(createRatingsRepository(db)));
    await new Promise((resolve) => server.listen(0, resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  beforeEach(() => {
    db.exec('DELETE FROM story_ratings');
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });

  it('reports health', async () => {
    assert.deepEqual(await request('GET', '/api/health'), { status: 200, body: { status: 'ok' } });
  });

  it('returns an empty summary for an unrated item', async () => {
    const res = await request('GET', '/api/ratings/42');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { itemId: 42, average: null, count: 0, userRating: null });
  });

  it('stores a rating and returns the updated summary', async () => {
    const res = await request('PUT', '/api/ratings/42', { voterId: ALICE, body: { rating: 4 } });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { itemId: 42, average: 4, count: 1, userRating: 4 });
  });

  it('keeps one rating per voter and item, replacing it on re-rate', async () => {
    await request('PUT', '/api/ratings/42', { voterId: ALICE, body: { rating: 2 } });
    await request('PUT', '/api/ratings/42', { voterId: ALICE, body: { rating: 5 } });
    await request('PUT', '/api/ratings/42', { voterId: BOB, body: { rating: 4 } });

    const forAlice = await request('GET', '/api/ratings/42', { voterId: ALICE });
    assert.deepEqual(forAlice.body, { itemId: 42, average: 4.5, count: 2, userRating: 5 });

    const anonymous = await request('GET', '/api/ratings/42');
    assert.deepEqual(anonymous.body, { itemId: 42, average: 4.5, count: 2, userRating: null });
  });

  it('rounds the average to two decimals', async () => {
    await request('PUT', '/api/ratings/7', { voterId: ALICE, body: { rating: 5 } });
    await request('PUT', '/api/ratings/7', { voterId: BOB, body: { rating: 4 } });
    await request('PUT', '/api/ratings/7', { voterId: 'carol-000000000000003', body: { rating: 4 } });
    const res = await request('GET', '/api/ratings/7');
    assert.equal(res.body.average, 4.33);
  });

  it('returns summaries for a batch of ids, including unrated ones', async () => {
    await request('PUT', '/api/ratings/1', { voterId: ALICE, body: { rating: 3 } });
    await request('PUT', '/api/ratings/2', { voterId: BOB, body: { rating: 1 } });

    const res = await request('GET', '/api/ratings?ids=1,2,3,1', { voterId: ALICE });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, {
      ratings: {
        1: { itemId: 1, average: 3, count: 1, userRating: 3 },
        2: { itemId: 2, average: 1, count: 1, userRating: null },
        3: { itemId: 3, average: null, count: 0, userRating: null },
      },
    });
  });

  for (const rating of [0, 6, 3.5, '4', null]) {
    it(`rejects rating ${JSON.stringify(rating)}`, async () => {
      const res = await request('PUT', '/api/ratings/42', { voterId: ALICE, body: { rating } });
      assert.equal(res.status, 400);
      assert.match(res.body.error, /rating/);
    });
  }

  it('rejects a rating without a voter id', async () => {
    const res = await request('PUT', '/api/ratings/42', { body: { rating: 3 } });
    assert.equal(res.status, 400);
    assert.match(res.body.error, /X-Voter-Id/);
  });

  it('rejects a malformed voter id', async () => {
    const res = await request('PUT', '/api/ratings/42', { voterId: 'short', body: { rating: 3 } });
    assert.equal(res.status, 400);
  });

  it('rejects invalid JSON', async () => {
    const res = await request('PUT', '/api/ratings/42', { voterId: ALICE, rawBody: '{nope' });
    assert.equal(res.status, 400);
    assert.match(res.body.error, /JSON/);
  });

  it('rejects an oversized body', async () => {
    const res = await request('PUT', '/api/ratings/42', { voterId: ALICE, rawBody: JSON.stringify({ rating: 3, pad: 'x'.repeat(2000) }) });
    assert.equal(res.status, 413);
  });

  for (const path of ['/api/ratings/abc', '/api/ratings/0', '/api/ratings/-1', '/api/ratings?ids=1,x', '/api/ratings']) {
    it(`rejects invalid ids in ${path}`, async () => {
      const res = await request('GET', path);
      assert.equal(res.status, 400);
    });
  }

  it('limits the batch size', async () => {
    const ids = Array.from({ length: 101 }, (_, i) => i + 1).join(',');
    const res = await request('GET', `/api/ratings?ids=${ids}`);
    assert.equal(res.status, 400);
  });

  it('returns 404 for unknown routes and 405 for unsupported methods', async () => {
    assert.equal((await request('GET', '/api/unknown')).status, 404);
    assert.equal((await request('DELETE', '/api/ratings/42', { voterId: ALICE })).status, 405);
    assert.equal((await request('POST', '/api/ratings')).status, 405);
  });

  it('persists ratings with the schema constraints', () => {
    assert.throws(() => db.prepare('INSERT INTO story_ratings (item_id, voter_id, rating) VALUES (1, ?, 9)').run(ALICE));
  });
});
