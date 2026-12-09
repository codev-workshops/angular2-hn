'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const { createRatingsServer } = require('./ratings-server');
const { RatingsStore } = require('./ratings-store');

function request(port, method, urlPath, body) {
  return new Promise((resolve, reject) => {
    const payload = body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : null;
    const headers = {};
    if (payload !== null) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = http.request(
      { hostname: '127.0.0.1', port, path: urlPath, method, headers },
      res => {
        const chunks = [];
        res.on('data', chunk => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try {
            json = text ? JSON.parse(text) : null;
          } catch (err) {
            json = null;
          }
          resolve({ status: res.statusCode, headers: res.headers, json, text });
        });
      }
    );

    req.on('error', reject);
    if (payload !== null) {
      req.write(payload);
    }
    req.end();
  });
}

async function runTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hn-ratings-test-'));
  const dbPath = path.join(tmpDir, 'ratings.json');
  const { server } = createRatingsServer({ dbPath });

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    // Health check
    const health = await request(port, 'GET', '/api/health');
    assert.strictEqual(health.status, 200);
    assert.deepStrictEqual(health.json, { status: 'ok' });

    // Empty ratings list
    const initial = await request(port, 'GET', '/api/ratings');
    assert.strictEqual(initial.status, 200);
    assert.deepStrictEqual(initial.json, { ratings: {} });

    // Store ratings via PUT and POST (1..5 scale)
    const putRes = await request(port, 'PUT', '/api/ratings/12345', { rating: 5 });
    assert.strictEqual(putRes.status, 200);
    assert.strictEqual(putRes.json.itemId, 12345);
    assert.strictEqual(putRes.json.rating, 5);
    assert.ok(putRes.json.updatedAt);

    const postRes = await request(port, 'POST', '/api/ratings/67890', { rating: 3 });
    assert.strictEqual(postRes.status, 200);
    assert.strictEqual(postRes.json.itemId, 67890);
    assert.strictEqual(postRes.json.rating, 3);

    // Retrieve single rating
    const getOne = await request(port, 'GET', '/api/ratings/12345');
    assert.strictEqual(getOne.status, 200);
    assert.strictEqual(getOne.json.rating, 5);

    // Batch retrieve with ?ids=
    const batch = await request(port, 'GET', '/api/ratings?ids=12345,99999');
    assert.strictEqual(batch.status, 200);
    assert.deepStrictEqual(Object.keys(batch.json.ratings), ['12345']);
    assert.strictEqual(batch.json.ratings['12345'].rating, 5);

    // Validation errors
    const tooLow = await request(port, 'PUT', '/api/ratings/12345', { rating: 0 });
    assert.strictEqual(tooLow.status, 400);

    const tooHigh = await request(port, 'PUT', '/api/ratings/12345', { rating: 6 });
    assert.strictEqual(tooHigh.status, 400);

    const fractional = await request(port, 'PUT', '/api/ratings/12345', { rating: 3.5 });
    assert.strictEqual(fractional.status, 400);

    const badId = await request(port, 'PUT', '/api/ratings/not-a-number', { rating: 4 });
    assert.strictEqual(badId.status, 400);

    const badJson = await request(port, 'PUT', '/api/ratings/12345', '{bad json');
    assert.strictEqual(badJson.status, 400);

    // Persistence across store reload
    const reloadedStore = new RatingsStore(dbPath);
    assert.strictEqual(reloadedStore.get(12345).rating, 5);
    assert.strictEqual(reloadedStore.get(67890).rating, 3);

    // Delete rating
    const delRes = await request(port, 'DELETE', '/api/ratings/12345');
    assert.strictEqual(delRes.status, 200);
    assert.deepStrictEqual(delRes.json, { deleted: true, itemId: 12345 });

    const missing = await request(port, 'GET', '/api/ratings/12345');
    assert.strictEqual(missing.status, 404);

    // CORS preflight
    const preflight = await request(port, 'OPTIONS', '/api/ratings/67890');
    assert.strictEqual(preflight.status, 204);
    assert.strictEqual(preflight.headers['access-control-allow-origin'], '*');

    console.log('All Ratings API tests passed.');
  } finally {
    await new Promise(resolve => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
