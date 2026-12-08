const { test, describe, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const databaseUrl = process.env.TEST_DATABASE_URL;

describe('PostgreSQL ratings repository', { skip: !databaseUrl && 'TEST_DATABASE_URL is not set' }, () => {
  let pool;
  let repository;

  before(async () => {
    const { Pool } = require('pg');
    const { migrate } = require('../src/migrate');
    const { createPgRatingsRepository } = require('../src/ratings-repository');
    pool = new Pool({ connectionString: databaseUrl });
    await migrate(pool);
    await migrate(pool);
    repository = createPgRatingsRepository(pool);
  });

  beforeEach(() => pool.query('TRUNCATE item_ratings'));

  after(() => pool && pool.end());

  test('returns empty summaries for unrated items', async () => {
    assert.deepEqual(await repository.getSummaries([1, 2], 'client-aaaaaaaa'), [
      { itemId: 1, average: null, count: 0, userRating: null },
      { itemId: 2, average: null, count: 0, userRating: null },
    ]);
  });

  test('upserts one rating per client and averages across clients', async () => {
    await repository.saveRating(100, 'client-aaaaaaaa', 1);
    await repository.saveRating(100, 'client-aaaaaaaa', 4);
    const summary = await repository.saveRating(100, 'client-bbbbbbbb', 5);
    assert.deepEqual(summary, { itemId: 100, average: 4.5, count: 2, userRating: 5 });

    const [anonymous] = await repository.getSummaries([100], null);
    assert.deepEqual(anonymous, { itemId: 100, average: 4.5, count: 2, userRating: null });
  });

  test('rounds the average to two decimals', async () => {
    await repository.saveRating(200, 'client-aaaaaaaa', 1);
    await repository.saveRating(200, 'client-bbbbbbbb', 1);
    await repository.saveRating(200, 'client-cccccccc', 2);
    const [summary] = await repository.getSummaries([200], null);
    assert.equal(summary.average, 1.33);
  });

  test('the database rejects ratings outside 1-5', async () => {
    await assert.rejects(repository.saveRating(300, 'client-aaaaaaaa', 6), /check constraint/);
    await assert.rejects(repository.saveRating(300, 'client-aaaaaaaa', 0), /check constraint/);
  });
});
