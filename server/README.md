# Ratings API

Small Node.js/Express service that stores 1-5 star ratings for Hacker News items shown in
angular-hnpwa. Hacker News data itself still comes from the read-only `node-hnapi`; this service
only owns ratings.

## Running locally

Requires Node.js 18+ and PostgreSQL.

```bash
cd server
npm install
createdb hn_ratings
DATABASE_URL=postgres://user:password@localhost:5432/hn_ratings npm start
```

Pending migrations in `db/migrations/` are applied on startup (or with `npm run migrate`).
`ng serve` proxies `/api` to `http://localhost:3000` (see `proxy.conf.json` in the repo root).

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | required | PostgreSQL connection string |
| `PORT` | `3000` | HTTP port |
| `CORS_ORIGIN` | unset | Allowed browser origin when the UI is served from another origin |

## API

Ratings are anonymous: the UI sends a random per-browser id in the `X-Client-Id` header
(8-64 chars of `A-Z a-z 0-9 -`). Each client has at most one rating per item; rating again
replaces it.

A rating summary looks like:

```json
{ "itemId": 8863, "average": 4.33, "count": 3, "userRating": 5 }
```

`average` and `userRating` are `null` when there is no rating.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/ratings?ids=1,2,3` | Summaries for up to 100 items, returned as `{ "ratings": { "<id>": summary } }` |
| `GET` | `/api/ratings/:itemId` | Summary for one item |
| `PUT` | `/api/ratings/:itemId` | Body `{ "rating": 1-5 }`, requires `X-Client-Id`; returns the updated summary |
| `GET` | `/health` | Liveness check |

Invalid ids, ratings or client ids return `400` with `{ "error": "..." }`.

## Database

`item_ratings` (`db/migrations/001_create_item_ratings.sql`):

| Column | Type | Notes |
| --- | --- | --- |
| `item_id` | `BIGINT` | HN item id, part of the primary key |
| `client_id` | `VARCHAR(64)` | Anonymous client id, part of the primary key |
| `rating` | `SMALLINT` | `CHECK (rating BETWEEN 1 AND 5)` |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | Default `now()` |

Applied migrations are tracked in `schema_migrations`; add new files instead of editing old ones.

## Tests

```bash
npm test                                                        # API tests (in-memory repository)
TEST_DATABASE_URL=postgres://user:password@localhost:5432/hn_ratings_test npm test   # + PostgreSQL tests
```
