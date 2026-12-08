'use strict';

const http = require('node:http');
const path = require('node:path');

const { createApp } = require('./app');
const { openDatabase } = require('./db');
const { createRatingsRepository } = require('./ratings-repository');

const port = Number(process.env.PORT || 3000);
const dbPath = process.env.RATINGS_DB_PATH || path.join(__dirname, '..', 'data', 'ratings.sqlite');

const db = openDatabase(dbPath);
const server = http.createServer(createApp(createRatingsRepository(db)));

server.listen(port, () => {
  console.log(`Ratings API listening on http://localhost:${port} (db: ${dbPath})`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
