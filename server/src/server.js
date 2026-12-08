'use strict';

const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const { openDatabase } = require('./db');
const { createApp } = require('./app');

const port = Number(process.env.PORT) || 3000;
const dbPath = process.env.RATINGS_DB_PATH || path.join(__dirname, '..', 'data', 'ratings.sqlite');

if (dbPath !== ':memory:') {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
}

const store = openDatabase(dbPath);
const server = http.createServer(createApp(store, { corsOrigin: process.env.RATINGS_CORS_ORIGIN }));

server.listen(port, () => {
  console.log(`Ratings API listening on http://localhost:${port} (db: ${dbPath})`);
});

function shutdown() {
  server.close(() => {
    store.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
