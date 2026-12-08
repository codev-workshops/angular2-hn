# AGENTS.md

Angular 9 Hacker News PWA (`src/`) plus a ratings API (`server/`). Review checklist: `REVIEW.md`.

## Frontend

- Node 17+ needs `NODE_OPTIONS=--openssl-legacy-provider` for the Angular 9 CLI.
- Dev server: `NODE_OPTIONS=--openssl-legacy-provider yarn start` (proxies `/api` to `localhost:3000` via `proxy.conf.json`).
- Tests: `NODE_OPTIONS=--openssl-legacy-provider npx ng test --watch=false --browsers=ChromeHeadless`.
- Lint: `yarn lint` (the base branch already has lint errors; don't add new ones).
- Production build (`ng build --prod`) fails on Node 18+ with a `mappings.wasm` source-map error; use Node 16 (`nvm use 16 && npx ng build --prod`).
- Star ratings: `RatingService` (`src/app/shared/services`) and `app-star-rating` (`src/app/shared/components/star-rating`); theme colors live in `src/app/shared/scss/_themes.scss`.

## Ratings API (`server/`)

- `cd server && npm install && DATABASE_URL=postgres://... npm start`; migrations in `server/db/migrations` run on startup.
- Tests: `npm test`; set `TEST_DATABASE_URL` to also run the PostgreSQL repository tests.
- See `server/README.md` for endpoints and schema.
