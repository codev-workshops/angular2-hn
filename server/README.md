# Ratings API

Small zero-dependency Node service that stores and serves 1–5 star ratings for Hacker News items.
Story data still comes from node-hnapi; this service only owns ratings, so the HN API is unchanged.

## Run

```bash
npm run start:api   # http://localhost:3000/api/ratings
npm start           # ng serve proxies /api -> http://localhost:3000 (proxy.conf.json)
npm run test:api
```

| Env var | Default | Purpose |
|---|---|---|
| `RATINGS_PORT` | `3000` | Listen port |
| `RATINGS_DB_FILE` | `server/data/ratings.json` | Database file (git-ignored) |

## Endpoints

Clients identify themselves with an anonymous `X-Client-Id` header (8–64 chars, `[A-Za-z0-9-]`),
generated once per browser by `SettingsService.ratingClientId`. One rating per client per item;
re-rating replaces the previous value.

| Method | Path | Body | Response |
|---|---|---|---|
| `GET` | `/api/ratings?ids=1,2,3` (max 100 ids) | – | `{ "ratings": { "<id>": RatingSummary } }` |
| `GET` | `/api/ratings/:itemId` | – | `RatingSummary` |
| `PUT` | `/api/ratings/:itemId` | `{ "rating": 1-5 }` | `RatingSummary` (after the write) |

`RatingSummary` = `{ itemId, average, count, userRating }` where `average` is rounded to 2 decimals
(`0` when unrated) and `userRating` is the caller's own rating or `null`. Invalid ids, ratings,
client ids or JSON return `400 { "error": "..." }`.

## Data model

One JSON document, written atomically (temp file + rename):

```json
{ "ratings": { "<itemId>": { "<clientId>": { "rating": 4, "updatedAt": "2026-12-08T18:00:00.000Z" } } } }
```

Equivalent relational schema, if this moves to a SQL database:

```sql
CREATE TABLE item_ratings (
  item_id    BIGINT      NOT NULL,
  client_id  VARCHAR(64) NOT NULL,
  rating     SMALLINT    NOT NULL CHECK (rating BETWEEN 1 AND 5),
  updated_at TIMESTAMP   NOT NULL,
  PRIMARY KEY (item_id, client_id)
);
```
