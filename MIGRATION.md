# Angular → React Migration Guide (`angular2-hn`)

Phase 0 (Baseline & Setup) consolidated reference for migrating `codev-workshops/angular2-hn` from Angular 9 to React 18 + Vite + TypeScript.

No Angular source files were modified or deleted in Phase 0. Detailed source-of-truth artifacts live in:
- [`docs/angular-inventory.md`](docs/angular-inventory.md) — full Angular code inventory, SCSS theme matrix, PWA config, and component-by-component migration checklist
- [`docs/baseline/behavior-notes.md`](docs/baseline/behavior-notes.md) — live behavior notes, API observations, settings dialog specs, and comment collapse/expand semantics
- [`docs/baseline/screenshots/`](docs/baseline/screenshots/) — 25 baseline PNGs (21 route × theme full-page captures + 4 interactive state captures)
- [`docs/baseline/api-requests.har`](docs/baseline/api-requests.har) & [`docs/baseline/api-requests.json`](docs/baseline/api-requests.json) — captured `node-hnapi` requests and responses
- [`react-app/`](react-app/) & [`playwright.config.ts`](playwright.config.ts) — React 18 + Vite + TypeScript scaffold and Playwright smoke suite

---

## 1. Environment & Node Version Requirements

| App | Runtime / Toolchain | Verified Commands | Notes |
|---|---|---|---|
| Legacy Angular 9 app (repo root) | **Node.js `v14.21.3`** (`npm 6.14.18`) via `nvm` (Angular 9 requires Node 10–14; fails on Node 24) | `nvm install 14 && nvm use 14`<br>`npm install --no-package-lock`<br>`NG_CLI_ANALYTICS=false npx ng serve --port 4200 --live-reload=false`<br>`NG_CLI_ANALYTICS=false npx ng build` | `--no-package-lock` avoids introducing an untracked lockfile alongside `yarn.lock`. `--live-reload=false` avoids a `Can't resolve 'querystring'` error in `webpack-dev-server` when installed via npm. Build output: `dist/angular-hnpwa`. |
| React 18 app (`react-app/`) | **Node.js `v24.22.3`** (`npm 10.8.3`) — any modern Node 18+ | `cd react-app && npm install`<br>`cd react-app && npm run build`<br>`cd react-app && npm run test:e2e` | From repo root, Playwright can also be invoked via `npx --prefix react-app playwright test` (see §5). |

---

## 2. Component, Service, Pipe & Module Inventory

Full details (selectors, inputs, template logic, SCSS line counts, and checklist) are in [`docs/angular-inventory.md`](docs/angular-inventory.md).

### Modules (6)
| Angular Module | Loading | Contents | React Equivalent |
|---|---|---|---|
| `AppModule` | Bootstrap | `AppComponent`, `FeedComponent`, `ItemComponent`, `ServiceWorkerModule` (prod only) | `src/main.tsx`, `src/App.tsx`, `vite-plugin-pwa` |
| `CoreModule` | Eager | `HeaderComponent`, `FooterComponent`, `SettingsComponent` | `src/components/` (`Header`, `Footer`, `SettingsModal`) |
| `ItemDetailsModule` | Lazy (`/item`) | `ItemDetailsComponent`, `CommentComponent` | Lazy route chunk (`React.lazy`) |
| `UserModule` | Lazy (`/user`) | `UserComponent` | Lazy route chunk (`React.lazy`) |
| `SharedComponentsModule` | Eager + lazy imports | `LoaderComponent`, `ErrorMessageComponent` | Shared UI components |
| `PipesModule` | Eager + lazy imports | `CommentPipe` | Pure utility `formatCommentCount(n)` |

### Components (11)
| Angular Component | Selector | Responsibility |
|---|---|---|
| `AppComponent` | `app-root` | Root theme class wrapper (`.body-cover`, `.wrapper`), layout shell, GA pageview tracking on `NavigationEnd` |
| `HeaderComponent` | `app-header` | Logo (`/news/1`), nav (`new`, `show`, `ask`, `jobs`) with active state + scroll-to-top, settings cog toggle |
| `FooterComponent` | `app-footer` | Static GitHub link |
| `SettingsComponent` | `app-settings` | Overlay modal: open-links-in-new-tab checkbox, 3 theme radios, font size & list spacing inputs |
| `FeedComponent` | `app-feed` | Paginated feed list (30/page), `<ol start>`, jobs blurb, `‹ Prev` / `More ›`, loader & error states |
| `ItemComponent` | `item` | Feed row: external vs internal link, domain, mobile/desktop subtext, job variant, font/spacing settings |
| `ItemDetailsComponent` | `app-item-details` | Story header (mobile back button + desktop), poll bars, sanitized HTML `content`, recursive comment list |
| `CommentComponent` | `app-comment` | Recursive comment node with `[-]`/`[+]` collapse (hides subtree without unmounting), deleted variant |
| `UserComponent` | `app-user` | User profile: mobile back button, `id`, `karma ★`, `created`, sanitized HTML `about` |
| `LoaderComponent` | `app-loader` | CSS animated themed loading bars |
| `ErrorMessageComponent` | `app-error-message` | CSS-drawn skull, contextual error message, offline hint text |

### Services, Pipes & Models
| Symbol | File | Summary |
|---|---|---|
| `HackerNewsAPIService` | `src/app/shared/services/hackernews-api.service.ts` | `unfetch`-backed observables against `https://node-hnapi.herokuapp.com`: `fetchFeed(feedType, page)`, `fetchItemContent(id)`, `fetchPollContent(id)`, `fetchUser(id)`. Page size = 30. Polls fetch option IDs `story.id + 1..n`. |
| `SettingsService` | `src/app/shared/services/settings.service.ts` | Root singleton persisting `openLinkInNewTab` (`false`), `theme` (`default`/`night`/`amoledblack`, initialized from `prefers-color-scheme`), `titleFontSize` (`"16"`), `listSpacing` (`"0"`) to `localStorage`; `showSettings` is transient. |
| `CommentPipe` | `src/app/shared/pipes/comment.pipe.ts` | `0`/falsy → `"discuss"`, `1` → `"1 comment"`, `n` → `"n comments"`. |
| Models | `src/app/shared/models/` | `Story`, `Comment`, `User`, `PollResult`, `Settings`, `FeedType` (`'poll' \| 'story' \| 'job'`). |

### Themes & PWA
- **Themes (`src/app/shared/scss/`)**: `default` (Day, `#b92b27` header, `#f5f5f5` wrapper), `night` (`#263238` wrapper, `#00c0ff` accents), `amoledblack` (`#000` bg, white translucent text). Responsive breakpoints: `$mobile-only` (`<=768px`), `$laptop-only` (`>=769px`), `$tablet-only` (`<=1024px`).
- **PWA (`ngsw-config.json`, `src/manifest.json`)**: App shell prefetch + lazy assets caching + `/index.html` SPA fallback; no API `dataGroups` currently configured.

---

## 3. Route Table

Extracted from `src/app/app.routes.ts` and mirrored as placeholder routes in `react-app/src/router.tsx`:

| Path | Angular Target | Route Data | Angular Loading | React Placeholder Target |
|---|---|---|---|---|
| `/` (exact) | Redirect → `/news/1` | — | — | `<Navigate to="/news/1" replace />` |
| `/news/:page` | `FeedComponent` | `{ feedType: 'news' }` | Eager | `<FeedPage feedType="news" />` |
| `/newest/:page` | `FeedComponent` | `{ feedType: 'newest' }` | Eager | `<FeedPage feedType="newest" />` |
| `/show/:page` | `FeedComponent` | `{ feedType: 'show' }` | Eager | `<FeedPage feedType="show" />` |
| `/ask/:page` | `FeedComponent` | `{ feedType: 'ask' }` | Eager | `<FeedPage feedType="ask" />` |
| `/jobs/:page` | `FeedComponent` | `{ feedType: 'jobs' }` | Eager | `<FeedPage feedType="jobs" />` |
| `/item/:id` | `ItemDetailsComponent` | — | Lazy (`ItemDetailsModule`) | `<ItemDetailsPage />` |
| `/user/:id` | `UserComponent` | — | Lazy (`UserModule`) | `<UserPage />` |

*Note:* The Angular app has no wildcard (`**`) route; Phase 1 should decide whether to add a 404 page or fallback redirect.

---

## 4. Baseline Screenshot & Capture References

Captured against live Angular 9 (`localhost:4200`, viewport `1280×800`) on 2026-12-08. Full behavior notes are in [`docs/baseline/behavior-notes.md`](docs/baseline/behavior-notes.md).

### Route × Theme Matrix (21 full-page PNGs)
| Route | Sample / Notes | Default | Night | AMOLED Black |
|---|---|---|---|---|
| `/news/1` | Live top stories (30 items) | [`news-default.png`](docs/baseline/screenshots/news-default.png) | [`news-night.png`](docs/baseline/screenshots/news-night.png) | [`news-amoled-black.png`](docs/baseline/screenshots/news-amoled-black.png) |
| `/newest/1` | Live newest stories | [`newest-default.png`](docs/baseline/screenshots/newest-default.png) | [`newest-night.png`](docs/baseline/screenshots/newest-night.png) | [`newest-amoled-black.png`](docs/baseline/screenshots/newest-amoled-black.png) |
| `/show/1` | Live Show HN | [`show-default.png`](docs/baseline/screenshots/show-default.png) | [`show-night.png`](docs/baseline/screenshots/show-night.png) | [`show-amoled-black.png`](docs/baseline/screenshots/show-amoled-black.png) |
| `/ask/1` | Live Ask HN | [`ask-default.png`](docs/baseline/screenshots/ask-default.png) | [`ask-night.png`](docs/baseline/screenshots/ask-night.png) | [`ask-amoled-black.png`](docs/baseline/screenshots/ask-amoled-black.png) |
| `/jobs/1` | YC jobs blurb + list | [`jobs-default.png`](docs/baseline/screenshots/jobs-default.png) | [`jobs-night.png`](docs/baseline/screenshots/jobs-night.png) | [`jobs-amoled-black.png`](docs/baseline/screenshots/jobs-amoled-black.png) |
| `/item/50803268` | 52 comments (48 rendered) | [`item-default.png`](docs/baseline/screenshots/item-default.png) | [`item-night.png`](docs/baseline/screenshots/item-night.png) | [`item-amoled-black.png`](docs/baseline/screenshots/item-amoled-black.png) |
| `/user/wglb` | **Upstream 404** (shows error screen) | [`user-default.png`](docs/baseline/screenshots/user-default.png) | [`user-night.png`](docs/baseline/screenshots/user-night.png) | [`user-amoled-black.png`](docs/baseline/screenshots/user-amoled-black.png) |

### Interactive State Captures & API Logs
- Settings dialog: [`settings-dialog-default.png`](docs/baseline/screenshots/settings-dialog-default.png), [`settings-dialog-night.png`](docs/baseline/screenshots/settings-dialog-night.png), [`settings-dialog-modified.png`](docs/baseline/screenshots/settings-dialog-modified.png)
- Comment collapse: [`item-comment-collapsed-default.png`](docs/baseline/screenshots/item-comment-collapsed-default.png)
- Network captures: [`docs/baseline/api-requests.har`](docs/baseline/api-requests.har) (default-theme `node-hnapi` HAR with response bodies) and [`docs/baseline/api-requests.json`](docs/baseline/api-requests.json) (all 21 requests across 3 themes)

### Key Upstream & Legacy Findings for Phase 1
1. **`node-hnapi.herokuapp.com/user/:id` returns HTTP 404 HTML** for all tested users (`wglb`, `pg`, `dang`). React should preserve the error UI and consider falling back to the official Firebase HN API (`https://hacker-news.firebaseio.com/v0/user/<id>.json`) for real user profiles.
2. **HTML sanitization**: Angular implicitly sanitizes `[innerHTML]` on story `content`, comment `content`, poll options, and user `about`. React must explicitly sanitize (e.g., `DOMPurify`) before rendering HTML.
3. **Settings & theme quirks**: Angular's number inputs save only on `keyup`, and OS `prefers-color-scheme` changes overwrite explicit user theme choices. Decide in Phase 1 whether to fix these UX quirks while preserving `localStorage` key compatibility.

---

## 5. React Scaffold & Stack Decisions (`react-app/`)

| Decision | Choice | Version | Rationale |
|---|---|---|---|
| Build tool | Vite (`@vitejs/plugin-react`) | `^5.4.21` | Fast HMR, first-class TypeScript/SCSS support, static SPA output compatible with Firebase Hosting |
| UI library | React + ReactDOM | `^18.3.1` | Target framework per Phase 0 spec |
| Language | TypeScript (strict) | `~5.6.3` | Type safety for HN API models and settings state |
| Routing | `react-router-dom` | `^6.30.6` | Declarative route tree with `<Navigate>` redirect, `NavLink` active states, and `React.lazy` support |
| Data fetching | `@tanstack/react-query` | `^5.108.6` | Installed as dependency (unwired in Phase 0); replaces RxJS `unfetch` observables with caching, cancellation, and error/loading states |
| PWA | `vite-plugin-pwa` | `^0.21.2` | Installed as devDependency (unwired in Phase 0); replaces `@angular/service-worker` (`ngsw-config.json`) |
| E2E testing | `@playwright/test` (Chromium) | `^1.65.2` | Root `playwright.config.ts` drives `react-app/e2e/smoke.spec.ts` against `vite preview` on port `4173` |

### Scripts & Playwright Invocation Note
- Because Phase 0 forbids modifying root `package.json` (which belongs to Angular 9), all React and Playwright dependencies live in `react-app/package.json` with scripts: `dev`, `build`, `preview`, `test:e2e`.
- Running Playwright:
  - From `react-app/`: `npm run test:e2e` (runs `playwright test --config=../playwright.config.ts`)
  - From repo root: `npx --prefix react-app playwright test`
  - *(Note: a bare `npx playwright test` from repo root without `@playwright/test` in root `package.json` downloads a separate Playwright binary that conflicts with `react-app/node_modules/@playwright/test`.)*

---

## 6. Phase 0 Exit Criteria & Phase 1 Entry Criteria

### Phase 0 Exit Criteria (Verified on `phase0`)
- [x] `docs/angular-inventory.md` committed with full component, service, pipe, module, route, theme, and PWA inventory.
- [x] `docs/baseline/` committed with 21 route × theme screenshots, 4 interactive state screenshots, HAR/JSON API logs, and `behavior-notes.md`.
- [x] `react-app/` scaffolded with Vite + React 18 + TypeScript, placeholder routes matching `app.routes.ts`, `@tanstack/react-query`, and `vite-plugin-pwa`.
- [x] `cd react-app && npm run build` succeeds cleanly.
- [x] Playwright smoke suite passes (verifying `/` → `/news/1` redirect and shell rendering).
- [x] Zero Angular files modified or deleted.
- [x] `MIGRATION.md` documents inventory, baselines, Node requirements, and stack decisions.

### Phase 1 Entry Criteria
Before starting Phase 1 (Core Shell, Theme System, Settings & Data Layer):
1. **Branching**: Create Phase 1 branch(es) from `phase0` (or `main` once `phase0` is merged).
2. **Product decisions to confirm**:
   - User profile API source: keep `node-hnapi` error state only, or switch `/user/:id` (or all endpoints) to Firebase HN API / `api.hnpwa.com`.
   - Settings quirks: fix `onChange` on number inputs and preserve explicit user theme over OS `prefers-color-scheme` changes.
   - Unknown routes: add a 404 / redirect to `/news/1` or mirror Angular's blank-outlet behavior.
3. **Technical prerequisites**:
   - Add `sass` (or port SCSS to CSS custom properties) and `dompurify` (`@types/dompurify`) to `react-app/package.json`.
   - Wire `QueryClientProvider` (`@tanstack/react-query`) and `SettingsProvider` (`localStorage`-backed) in `react-app/src/main.tsx`.
   - Port global theme styles (`default`, `night`, `amoledblack`) and verify visual parity against `docs/baseline/screenshots/` via Playwright.
