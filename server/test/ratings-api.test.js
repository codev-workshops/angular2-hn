'use strict';

const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { openDatabase } = require('../src/db');
const { createApp } = require('../src/app');

const VOTER_A = 'voter-aaaaaaaa';
const VOTER_B = 'voter-bbbbbbbb';

let store;
let server;
let baseUrl;

beforeEach(async () => {
  store = openDatabase(':memory:');
  server = http.createServer(createApp(store));
  await new Promise(resolve => server.listen(0, resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
});

afterEach(async () => {
  await new Promise(resolve => server.close(resolve));
  store.close();
});

function request(path, { method = 'GET', voterId, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (voterId) {
    headers['X-Voter-Id'] = voterId;
  }
  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  }).then(async res => ({ status: res.status, headers: res.headers, body: res.status === 204 ? null : await res.json() }));
}

test('unrated item returns an empty summary', async () => {
  const res = await request('/ratings/42', { voterId: VOTER_A });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { itemId: 42, average: 0, count: 0, userRating: null });
});

test('PUT stores a rating and returns the updated summary', async () => {
  const res = await request('/ratings/42', { method: 'PUT', voterId: VOTER_A, body: { rating: 4 } });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { itemId: 42, average: 4, count: 1, userRating: 4 });
});

test('re-rating by the same voter updates instead of adding a vote', async () => {
  await request('/ratings/42', { method: 'PUT', voterId: VOTER_A, body: { rating: 2 } });
  const res = await request('/ratings/42', { method: 'PUT', voterId: VOTER_A, body: { rating: 5 } });
  assert.deepEqual(res.body, { itemId: 42, average: 5, count: 1, userRating: 5 });
});

test('average aggregates across voters and userRating is per voter', async () => {
  await request('/ratings/42', { method: 'PUT', voterId: VOTER_A, body: { rating: 5 } });
  await request('/ratings/42', { method: 'PUT', voterId: VOTER_B, body: { rating: 2 } });
  const asB = await request('/ratings/42', { voterId: VOTER_B });
  assert.deepEqual(asB.body, { itemId: 42, average: 3.5, count: 2, userRating: 2 });
  const anonymous = await request('/ratings/42');
  assert.equal(anonymous.body.userRating, null);
});

test('batch GET returns one summary per requested id, in order', async () => {
  await request('/ratings/2', { method: 'PUT', voterId: VOTER_A, body: { rating: 3 } });
  const res = await request('/ratings?ids=1,2,1', { voterId: VOTER_A });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, {
    ratings: [
      { itemId: 1, average: 0, count: 0, userRating: null },
      { itemId: 2, average: 3, count: 1, userRating: 3 },
    ],
  });
});

test('DELETE removes the voter rating', async () => {
  await request('/ratings/42', { method: 'PUT', voterId: VOTER_A, body: { rating: 3 } });
  const res = await request('/ratings/42', { method: 'DELETE', voterId: VOTER_A });
  assert.deepEqual(res.body, { itemId: 42, average: 0, count: 0, userRating: null });
});

for (const rating of [0, 6, 3.5, '4', null]) {
  test(`rejects out-of-range or non-integer rating ${JSON.stringify(rating)}`, async () => {
    const res = await request('/ratings/42', { method: 'PUT', voterId: VOTER_A, body: { rating } });
    assert.equal(res.status, 400);
    assert.match(res.body.error.message, /1 to 5/);
  });
}

test('rejects writes without a valid voter id', async () => {
  const missing = await request('/ratings/42', { method: 'PUT', body: { rating: 3 } });
  assert.equal(missing.status, 400);
  const invalid = await request('/ratings/42', { method: 'PUT', voterId: 'bad id!', body: { rating: 3 } });
  assert.equal(invalid.status, 400);
});

test('rejects invalid item ids and oversized batches', async () => {
  assert.equal((await request('/ratings?ids=1,abc')).status, 400);
  assert.equal((await request('/ratings')).status, 400);
  const tooMany = Array.from({ length: 101 }, (_, i) => i + 1).join(',');
  assert.equal((await request(`/ratings?ids=${tooMany}`)).status, 400);
  assert.equal((await request('/ratings/0')).status, 400);
});

test('rejects malformed JSON bodies', async () => {
  const res = await fetch(`${baseUrl}/ratings/42`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-Voter-Id': VOTER_A },
    body: '{not json',
  });
  assert.equal(res.status, 400);
});

test('answers CORS preflight for the configured origin', async () => {
  const res = await request('/ratings/42', { method: 'OPTIONS' });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:4200');
  assert.match(res.headers.get('access-control-allow-headers'), /X-Voter-Id/);
});

test('unknown routes return 404', async () => {
  assert.equal((await request('/nope')).status, 404);
});
