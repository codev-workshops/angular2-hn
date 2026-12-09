'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { RatingsStore } = require('./ratings-store');
const { createServer } = require('./ratings-api');

function request(port, method, reqPath, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const payload = body !== undefined ? JSON.stringify(body) : null;
    const reqHeaders = Object.assign({}, headers);
    if (payload !== null) {
      reqHeaders['Content-Type'] = 'application/json';
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
    }
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      path: reqPath,
      method,
      headers: reqHeaders
    }, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        let json = null;
        if (raw) {
          try {
            json = JSON.parse(raw);
          } catch (e) {
            json = raw;
          }
        }
        resolve({ status: res.statusCode, headers: res.headers, body: json });
      });
    });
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
  const store = new RatingsStore(dbPath);
  const server = createServer({ store });

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    // 1. Health check
    const health = await request(port, 'GET', '/api/health');
    assert.strictEqual(health.status, 200);
    assert.deepStrictEqual(health.body, { status: 'ok' });

    // 2. Unrated item returns zeroed summary
    const empty = await request(port, 'GET', '/api/ratings/101', undefined, { 'X-Client-Id': 'user-a' });
    assert.strictEqual(empty.status, 200);
    assert.deepStrictEqual(empty.body, { itemId: 101, average: 0, count: 0, userRating: null });

    // 3. Reject invalid ratings (0, 6, float, string)
    for (const invalid of [0, 6, 3.5, '5', null]) {
      const res = await request(port, 'PUT', '/api/ratings/101', { rating: invalid }, { 'X-Client-Id': 'user-a' });
      assert.strictEqual(res.status, 400, `Expected 400 for rating=${invalid}`);
    }

    // 4. Reject invalid itemId
    const badId = await request(port, 'GET', '/api/ratings/abc');
    assert.strictEqual(badId.status, 400);

    // 5. Store a rating for user-a
    const rateA = await request(port, 'PUT', '/api/ratings/101', { rating: 4 }, { 'X-Client-Id': 'user-a' });
    assert.strictEqual(rateA.status, 200);
    assert.deepStrictEqual(rateA.body, { itemId: 101, average: 4, count: 1, userRating: 4 });

    // 6. Store a rating for user-b -> average updates to 4.5, count 2
    const rateB = await request(port, 'PUT', '/api/ratings/101', { rating: 5 }, { 'X-Client-Id': 'user-b' });
    assert.strictEqual(rateB.status, 200);
    assert.deepStrictEqual(rateB.body, { itemId: 101, average: 4.5, count: 2, userRating: 5 });

    // 7. Update user-a rating to 2 -> count stays 2, average becomes 3.5
    const updateA = await request(port, 'PUT', '/api/ratings/101', { rating: 2 }, { 'X-Client-Id': 'user-a' });
    assert.strictEqual(updateA.status, 200);
    assert.deepStrictEqual(updateA.body, { itemId: 101, average: 3.5, count: 2, userRating: 2 });

    // 8. Batch fetch returns requested items with per-user rating
    await request(port, 'PUT', '/api/ratings/202', { rating: 5 }, { 'X-Client-Id': 'user-a' });
    const batch = await request(port, 'GET', '/api/ratings?itemIds=101,202,303', undefined, { 'X-Client-Id': 'user-a' });
    assert.strictEqual(batch.status, 200);
    assert.deepStrictEqual(batch.body.ratings['101'], { itemId: 101, average: 3.5, count: 2, userRating: 2 });
    assert.deepStrictEqual(batch.body.ratings['202'], { itemId: 202, average: 5, count: 1, userRating: 5 });
    assert.deepStrictEqual(batch.body.ratings['303'], { itemId: 303, average: 0, count: 0, userRating: null });

    // 9. Persistence across store reload
    const reloadedStore = new RatingsStore(dbPath);
    assert.deepStrictEqual(reloadedStore.getRating(101, 'user-a'), {
      itemId: 101,
      average: 3.5,
      count: 2,
      userRating: 2
    });

    // 10. Delete user-a's rating
    const deleted = await request(port, 'DELETE', '/api/ratings/101', undefined, { 'X-Client-Id': 'user-a' });
    assert.strictEqual(deleted.status, 200);
    assert.deepStrictEqual(deleted.body, { itemId: 101, average: 5, count: 1, userRating: null });

    // 11. Unknown route returns 404
    const notFound = await request(port, 'GET', '/api/unknown');
    assert.strictEqual(notFound.status, 404);

    // 12. CORS preflight returns 204
    const preflight = await request(port, 'OPTIONS', '/api/ratings/101');
    assert.strictEqual(preflight.status, 204);

    process.stdout.write('All 12 Ratings API tests passed.\n');
  } finally {
    await new Promise(resolve => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runTests().catch(err => {
  process.stderr.write(`Ratings API test failed: ${err.stack || err}\n`);
  process.exit(1);
});
