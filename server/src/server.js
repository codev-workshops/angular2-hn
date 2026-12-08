const { Pool } = require('pg');

const { createApp } = require('./app');
const { migrate } = require('./migrate');
const { createPgRatingsRepository } = require('./ratings-repository');

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL must be set, e.g. postgres://user:password@localhost:5432/hn_ratings');
  }
  const port = Number(process.env.PORT || 3000);
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  await migrate(pool);

  const app = createApp({
    repository: createPgRatingsRepository(pool),
    corsOrigin: process.env.CORS_ORIGIN,
  });
  const server = app.listen(port, () => console.log(`Ratings API listening on port ${port}`));

  const shutdown = () => server.close(() => pool.end().then(() => process.exit(0)));
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
