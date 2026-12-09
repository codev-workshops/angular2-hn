'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { createRatingsServer } = require('./index');
const { RatingsStore } = require('./ratings-store');

function request(port, method, reqPath, body) {
  return new Promise((resolve, reject) => {
    const data = body !== undefined ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: reqPath,
        method,
        headers: data
          ? {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(data)
            }
          : {}
      },
      res => {
        let raw = '';
        res.on('data', chunk => {
          raw += chunk;
        });
        res.on('end', () => {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: raw ? JSON.parse(raw) : null
          });
        });
      }
    );
    req.on('error', reject);
    if (data) {
      req.write(data);
    }
    req.end();
  });
}

async function runTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hn-ratings-test-'));
  const dbPath = path.join(tmpDir, 'ratings.json');

  // 1. Store persistence test
  const storeA = new RatingsStore(dbPath);
  const saved = storeA.setRating(1001, 5);
  assert.strictEqual(saved.storyId, 1001);
  assert.strictEqual(saved.rating, 5);
  assert.ok(saved.updatedAt);

  const storeB = new RatingsStore(dbPath);
  assert.strictEqual(storeB.getByStoryId(1001).rating, 5);
  assert.throws(() => storeB.setRating(1001, 0), RangeError);
  assert.throws(() => storeB.setRating(1001, 6), RangeError);
  assert.throws(() => storeB.setRating(1001, 3.5), RangeError);
  assert.throws(() => storeB.setRating(-1, 3), RangeError);

  // 2. HTTP API tests
  const server = createRatingsServer({ dbPath });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const health = await request(port, 'GET', '/api/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.body.status, 'ok');

    const cors = await request(port, 'OPTIONS', '/api/ratings/1001');
    assert.strictEqual(cors.status, 204);
    assert.strictEqual(cors.headers['access-control-allow-origin'], '*');

    const unrated = await request(port, 'GET', '/api/ratings/9999');
    assert.strictEqual(unrated.status, 200);
    assert.strictEqual(unrated.body.storyId, 9999);
    assert.strictEqual(unrated.body.rating, 0);

    const putRes = await request(port, 'PUT', '/api/ratings/2002', { rating: 4 });
    assert.strictEqual(putRes.status, 200);
    assert.strictEqual(putRes.body.storyId, 2002);
    assert.strictEqual(putRes.body.rating, 4);

    const postRes = await request(port, 'POST', '/api/ratings/3003', { rating: 1 });
    assert.strictEqual(postRes.status, 200);
    assert.strictEqual(postRes.body.rating, 1);

    const batchRes = await request(port, 'GET', '/api/ratings?ids=1001,2002,9999');
    assert.strictEqual(batchRes.status, 200);
    assert.strictEqual(batchRes.body.ratings['1001'].rating, 5);
    assert.strictEqual(batchRes.body.ratings['2002'].rating, 4);
    assert.strictEqual(batchRes.body.ratings['9999'], undefined);

    const invalidRating = await request(port, 'PUT', '/api/ratings/2002', { rating: 6 });
    assert.strictEqual(invalidRating.status, 400);

    const invalidId = await request(port, 'GET', '/api/ratings/not-a-number');
    assert.strictEqual(invalidId.status, 400);

    const delRes = await request(port, 'DELETE', '/api/ratings/2002');
    assert.strictEqual(delRes.status, 200);
    assert.strictEqual(delRes.body.rating, 0);

    const afterDel = await request(port, 'GET', '/api/ratings/2002');
    assert.strictEqual(afterDel.status, 200);
    assert.strictEqual(afterDel.body.rating, 0);

    console.log('All Ratings API and Store tests passed.');
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
