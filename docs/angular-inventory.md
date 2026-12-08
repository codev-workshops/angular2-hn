# Angular Inventory — `angular2-hn` (Phase 0 baseline)

Read-only inventory of the Angular 9 app on `main`, used as the source of truth for the Angular → React migration.
Nothing in this document changes app behaviour; it records what exists today, including quirks that the React port must either reproduce or consciously fix.

- Framework: Angular `~9.0.1`, RxJS `~6.5.4` (+ `rxjs-compat`), TypeScript `~3.7.5`, SCSS
- HTTP: `unfetch` wrapped in an RxJS `Observable` (no `HttpClient`)
- PWA: `@angular/service-worker` (`ngsw-config.json`), enabled only in production builds
- Analytics: Google Analytics `analytics.js` (`UA-66348622-3`) loaded inline in `src/index.html`
- Hosting: Firebase (SPA rewrite `** → /index.html`)
- Tests on `main`: no `*.spec.ts` unit tests; `e2e/` contains only the stale CLI default Protractor spec (expects "Welcome to angular-hnpwa!")

---

## 1. File / module map

```
src/
├── main.ts                     bootstrap AppModule; enableProdMode() when environment.production
├── index.html                  shell, meta/OG tags, manifest links, GA snippet, splash loader
├── styles.scss                 global styles; imports shared/scss/_themes.scss
├── manifest.json               web app manifest (see §7)
├── environments/environment{,.prod}.ts   { production: false | true }
└── app/
    ├── app.module.ts           root NgModule
    ├── app.routes.ts           root route table (see §3)
    ├── app.component.{ts,html,scss}
    ├── core/                   CoreModule: Header, Footer, Settings
    ├── feeds/                  Feed + Item (declared in AppModule, eagerly loaded)
    ├── item-details/           ItemDetailsModule (lazy): ItemDetails + Comment
    ├── user/                   UserModule (lazy): User
    └── shared/
        ├── components/         SharedComponentsModule: Loader, ErrorMessage
        ├── models/             Story, Comment, User, PollResult, Settings, FeedType
        ├── pipes/              PipesModule: CommentPipe
        ├── services/           HackerNewsAPIService, SettingsService
        └── scss/               _media, _theme_variables, _themes
```

### Modules

| Module | File | Declarations | Imports | Exports | Providers | Loading |
|---|---|---|---|---|---|---|
| `AppModule` | `app.module.ts` | `AppComponent`, `FeedComponent`, `ItemComponent` | `BrowserModule`, `routing` (`RouterModule.forRoot`), `CoreModule`, `SharedComponentsModule`, `PipesModule`, `ServiceWorkerModule.register('ngsw-worker.js', { enabled: environment.production })` | — | `HackerNewsAPIService`, `SettingsService` | bootstrap (`AppComponent`) |
| `CoreModule` | `core/core.module.ts` | `HeaderComponent`, `FooterComponent`, `SettingsComponent` | `CommonModule`, `RouterModule` | `HeaderComponent`, `FooterComponent` | — | eager |
| `ItemDetailsModule` | `item-details/item-details.module.ts` | `ItemDetailsComponent`, `CommentComponent` | `SharedComponentsModule`, `CommonModule`, `RouterModule`, `PipesModule`, `RouterModule.forChild([{ path: ':id', component: ItemDetailsComponent }])` | `ItemDetailsComponent`, `RouterModule` | — | lazy (`/item`) |
| `UserModule` | `user/user.module.ts` | `UserComponent` | `CommonModule`, `SharedComponentsModule`, `RouterModule.forChild([{ path: ':id', component: UserComponent }])` | `UserComponent`, `RouterModule` | — | lazy (`/user`) |
| `SharedComponentsModule` | `shared/components/shared-components.module.ts` | `LoaderComponent`, `ErrorMessageComponent` | `CommonModule` | same as declarations | — | eager + re-imported by lazy modules |
| `PipesModule` | `shared/pipes/pipes.module.ts` | `CommentPipe` | — | `CommentPipe` | — | eager + re-imported by `ItemDetailsModule` |

`SettingsService` is also `providedIn: 'root'` and listed in `AppModule.providers` (harmless duplication — still a singleton at root injector).

---

## 2. Components

### 2.1 `AppComponent` — `app/app.component.*`
- Selector: `app-root`
- Injects: `SettingsService`, `Router`
- State: `settings` (reference to the shared `SettingsService.settings` object); `theme: string` (declared, unused)
- Template: `<div class="{{ settings.theme }}">` → `.body-cover` (fixed full-viewport background) + `.wrapper` containing `<app-header>`, `<router-outlet>`, `<app-footer>`
- Side effects: on every `NavigationEnd`, calls `ga('set', 'page', event.urlAfterRedirects)` and `ga('send', 'pageview')` (global `ga` declared via `declare let ga: Function`)
- Styles: `.wrapper` width 85% (100% on mobile), Helvetica Neue Light stack, 15px, line-height 1.3

### 2.2 `HeaderComponent` — `core/header/`
- Selector: `app-header`
- Injects: `SettingsService`
- Methods: `toggleSettings()` → `SettingsService.toggleSettings()`; `scrollTop()` → `window.scrollTo(0, 0)`
- Template:
  - Logo link `routerLink="/news/1"` (`.logo-inner` coloured square + `assets/images/logo.svg`)
  - Nav: `new → /newest/1`, `show → /show/1`, `ask → /ask/1`, `jobs → /jobs/1`, separated by `|`; each uses `routerLinkActive="active"` and `(click)="scrollTop()"`
  - Cog icon `assets/images/cog.svg` toggles settings
  - `<app-settings *ngIf="settings.showSettings">` rendered inside `<header>`

### 2.3 `FooterComponent` — `core/footer/`
- Selector: `app-footer`; static. "Show this project some ❤ on GitHub" → `https://github.com/hdjirdeh/angular2-hn` (`target="_blank" rel="noopener"`)

### 2.4 `SettingsComponent` — `core/settings/`
- Selector: `app-settings` (modal overlay `#popup1.overlay > .popup`)
- Injects: `SettingsService`
- Methods → service: `closeSettings()` → `toggleSettings()`; `toggleOpenLinksInNewTab()`; `selectTheme(theme)` → `setTheme`; `changeTitleFont(val)` → `setFont`; `changeSpacing(val)` → `setSpacing`
- Controls:
  - Checkbox "Open links in a new tab" (`[checked]="settings.openLinkInNewTab"`, `(change)`)
  - Radio group (`name="theme"`): `default` "Default", `night` "Night", `amoledblack` "Black (AMOLED)"; bound via `(click)`
  - Number input "Font size" (`min=1`, value `settings.titleFontSize`) — updates on `(keyup)` only
  - Number input "List spacing" (`min=0`, value `settings.listSpacing`) — updates on `(keyup)` only
- Quirk: both number inputs also carry `name="theme"`; spinner-arrow clicks do not fire `keyup`, so they don't persist

### 2.5 `FeedComponent` — `feeds/feed/`
- Selector: `app-feed`; routed component for `/<feedType>/:page`
- Injects: `HackerNewsAPIService`, `ActivatedRoute`
- State: `items: Story[]`, `feedType`, `pageNum`, `listStart`, `errorMessage = ''`, `typeSub`, `pageSub`
- Logic:
  - `route.data` → `feedType` (`news|newest|show|ask|jobs`, from parent route `data`)
  - `route.params` → `pageNum = +params.page || 1` → `fetchFeed(feedType, pageNum)`
  - next: `items = items`; error: `errorMessage = 'Could not load ' + feedType + ' stories.'`; complete: `listStart = (pageNum - 1) * 30 + 1` and `window.scrollTo(0, 0)`
- Template:
  - `<app-loader>` while `!items && !errorMessage`; `<app-error-message>` when `!items && errorMessage`
  - Jobs header blurb (YC / Triplebyte link) when `feedType === 'jobs'`
  - `<ol start="{{listStart}}">` of `<item>` (class `list-margin` unless jobs). Guard `*ngIf="feedType !== 'new'"` is always true (route is `newest`)
  - Nav: "‹ Prev" → `['/' + feedType, pageNum - 1]` when `listStart !== 1`; "More ›" → `pageNum + 1` when `items.length === 30`
- Quirks: subscriptions never unsubscribed; on page change `items` is not reset (old list stays until new data arrives, no loader); nested fetch not cancelled on rapid param changes

### 2.6 `ItemComponent` — `feeds/item/`
- Selector: `item` (no `app-` prefix); `@Input() item: Story`
- Injects: `SettingsService`
- Getter: `hasUrl` → `item.url.indexOf('http') === 0` (self posts from node-hnapi have relative `item?id=…` URLs)
- Template:
  - Wrapper `margin-bottom: settings.listSpacing + 'px'`
  - Title `font-size: settings.titleFontSize + 'px'`; external `href` (with `target="_blank" rel="noopener"` when `openLinkInNewTab`) if `hasUrl`, else `routerLink ['/item', id]`; `(domain)` shown when present
  - `.subtext-palm` (mobile): user link, `points ★`, `time_ago • N comments`
  - `.subtext-laptop` (desktop): `N points by <user> time_ago | N comments`
  - Jobs (`type === 'job'`) hide points/user/comments
  - Uses `comment` pipe for `comments_count`

### 2.7 `ItemDetailsComponent` — `item-details/`
- Selector: `app-item-details`; routed for `/item/:id` (lazy)
- Injects: `HackerNewsAPIService`, `SettingsService`, `ActivatedRoute`, `Location`
- Logic: `params.id` (numeric) → `fetchItemContent(id)`; error → `'Could not load item comments.'`; `window.scrollTo(0,0)` on init; `goBack()` → `Location.back()`; `hasUrl` same as ItemComponent
- Template:
  - Loader / error message as in Feed
  - Mobile header (`.mobile.item-header`): back button + title
  - Laptop header (`.laptop`, `item-header` class when `comments_count > 0 || type === 'job'`, `head-margin` when `item.text`): title, domain, subtext (points/user/time/comments)
  - Poll results when `type === 'poll'`: each option `[innerHTML]=content`, `points`, bar width `points / poll_votes_count * 100 %`
  - `<p class="subject" [innerHTML]="item.content">`
  - `<ul class="comment-list">` of `<app-comment [comment]>`
- Security: relies on Angular's built-in `[innerHTML]` sanitization. React port must sanitize (e.g. DOMPurify) before `dangerouslySetInnerHTML`.

### 2.8 `CommentComponent` — `item-details/comment/`
- Selector: `app-comment`; `@Input() comment: Comment`; `collapse = false` (set in `ngOnInit`)
- Recursive: renders `comment.comments` as nested `<app-comment>` in `.subtree`
- Non-deleted: meta row `[-]/[+]` toggle, user link `['/user', user]`, `time_ago`; body `[innerHTML]=content`; collapsed via `[hidden]` (children stay mounted); `.meta-collapse` class when collapsed
- Deleted: `[deleted] | Comment Deleted`

### 2.9 `UserComponent` — `user/`
- Selector: `app-user`; routed for `/user/:id` (lazy)
- Injects: `HackerNewsAPIService`, `ActivatedRoute`, `Location`
- Logic: `params.id` → `fetchUser(id)`; error → `'Could not load user ' + id + '.'`; `goBack()`
- Template: loader/error; mobile header "Profile: {id}" with back button; `.main-details` (`id`, `karma ★`, "Created {created}"); `.other-details` `[innerHTML]=about` when present

### 2.10 `LoaderComponent` — `shared/components/loader/`
- Selector: `app-loader`; static CSS animated "Loading..." bars (`.loading-section > .loader`), themed via `.loader` colour

### 2.11 `ErrorMessageComponent` — `shared/components/error-message/`
- Selector: `app-error-message`; `@Input() message: string`
- CSS-drawn skull (`.skull > .head > .crack`, `.mouth > .teeth`, size `$skull-size: 200px`), bold message, and fixed text: "If you are offline viewing, you'll need to visit this page with a network connection first before it can work offline."

---

## 3. Routing (`src/app/app.routes.ts`)

`RouterModule.forRoot(routes)` with default (path) location strategy. Every feed parent uses the same children: `[{ path: ':page', component: FeedComponent }]`.

| Path | Target | Route data | Loading |
|---|---|---|---|
| `''` (exact, `pathMatch: 'full'`) | redirect → `news/1` | — | — |
| `news/:page` | `FeedComponent` | `{ feedType: 'news' }` | eager |
| `newest/:page` | `FeedComponent` | `{ feedType: 'newest' }` | eager |
| `show/:page` | `FeedComponent` | `{ feedType: 'show' }` | eager |
| `ask/:page` | `FeedComponent` | `{ feedType: 'ask' }` | eager |
| `jobs/:page` | `FeedComponent` | `{ feedType: 'jobs' }` | eager |
| `item/:id` | `ItemDetailsComponent` | — | lazy: `import('./item-details/item-details.module').then(m => m.ItemDetailsModule)` |
| `user/:id` | `UserComponent` | — | lazy: `import('./user/user.module').then(m => m.UserModule)` |

Behaviour notes:
- No wildcard (`**`) route: unknown URLs (and bare `/news`, `/item`, `/user` without a param) fail navigation and render only header/footer. Decide whether React adds a 404 / redirect.
- Route data feeds `FeedComponent.feedType`; `pageNum` defaults to 1 only if `:page` is falsy (unreachable given the route shape).
- `routerLinkActive="active"` is used on header/nav links.
- Firebase rewrites all paths to `/index.html`, so deep links work on hosting.

---

## 4. `HackerNewsAPIService` (`shared/services/hackernews-api.service.ts`)

- Base URL: `https://node-hnapi.herokuapp.com` (hard-coded; not in `environment.ts`)
- Transport: `lazyFetch<T>(url)` — cold `Observable` wrapping `unfetch`; emits `res.json()` once then completes; network or JSON-parse failures → `error`. Unsubscribe sets a cancel flag so late responses are dropped (request itself is not aborted). Non-2xx with a JSON body is emitted as data (no status check).

| Method | Request | Returns | Notes |
|---|---|---|---|
| `fetchFeed(feedType, page)` | `GET /{feedType}?page={page}` (`news`, `newest`, `show`, `ask`, `jobs`) | `Story[]` | API page size is 30 (`listStart` math and "More" check assume 30) |
| `fetchItemContent(id)` | `GET /item/{id}` | `Story` (with nested `comments`) | If `type === 'poll'`: sets `poll_votes_count = 0`, then for `i = 1..poll.length` calls `fetchPollContent(story.id + i)` and asynchronously replaces `story.poll[i-1]` and adds `points` to `poll_votes_count` — mutates the already-emitted object (relies on Angular change detection). Assumes poll option IDs are `id+1…id+n`. |
| `fetchPollContent(id)` | `GET /item/{id}` | `PollResult` (`points`, `content`) | |
| `fetchUser(id)` | `GET /user/{id}` | `User` | |

Pagination semantics:
- 1-based page numbers in both URL (`/news/2`) and API (`?page=2`).
- Ordered list numbering starts at `(page - 1) * 30 + 1`.
- "‹ Prev" shown when `listStart !== 1` (page > 1; `listStart` is only computed on request completion). "More ›" shown only when the page returned exactly 30 items. No total-count / last-page knowledge.

### Models (`shared/models/`)

| Model | Fields |
|---|---|
| `Story` (class) | `id: number`, `title`, `points: number`, `user`, `time: number`, `time_ago: number` (actually a string from API), `type: FeedType`, `url`, `domain`, `comments: Comment[]`, `comments_count: number`, `poll: PollResult[]`, `poll_votes_count: number`, `deleted`, `dead`. Templates also read `content` and `text` (not declared). |
| `Comment` (class) | `id`, `level`, `user`, `time`, `time_ago: string`, `content` (HTML), `deleted`, `comments: Comment[]` |
| `User` (class) | `id: string`, `crated_time: number` (typo), `created: string`, `karma`, `avg`, `about` (HTML) |
| `PollResult` (class) | `points: number`, `content: string` |
| `Settings` (interface) | `showSettings: boolean`, `openLinkInNewTab: boolean`, `theme: string`, `titleFontSize: string`, `listSpacing: string` |
| `FeedType` (type) | `'poll' \| 'story' \| 'job'` — this is the *item* type, not the feed route name |

### Pipe

| Pipe | File | Behaviour |
|---|---|---|
| `comment` (`CommentPipe`, pure) | `shared/pipes/comment.pipe.ts` | `n > 0` → `"1 comment"` / `"N comments"`; otherwise `"discuss"` |

---

## 5. `SettingsService` (`shared/services/settings.service.ts`)

Singleton (`providedIn: 'root'`) holding a single mutable `settings` object shared by reference with App, Header, Settings, Item and ItemDetails components (they read `settings.*` directly; Angular change detection propagates updates).

| Key | Default | localStorage key | Read | Write | Stored as |
|---|---|---|---|---|---|
| `showSettings` | `false` | — (not persisted) | — | `toggleSettings()` | — |
| `openLinkInNewTab` | `false` | `openLinkInNewTab` | `JSON.parse(...)` if present | `toggleOpenLinksInNewTab()` | `"true"` / `"false"` |
| `theme` | `'default'` → overridden by `initTheme()` | `theme` | `initTheme()` | `setTheme(theme)` | `"default"` / `"night"` / `"amoledblack"` |
| `titleFontSize` | `'16'` | `titleFontSize` | raw string if present | `setFont(size)` | string (px, no unit) |
| `listSpacing` | `'0'` | `listSpacing` | raw string if present | `setSpacing(space)` | string (px, no unit) |

Theme resolution:
1. Constructor subscribes to `window.matchMedia('(prefers-color-scheme: dark)')` `change` → `night` if matches else `default`, via `setTheme` (persists to localStorage).
2. `initTheme()`: if `localStorage.theme` exists use it; otherwise dispatches a synthetic `MediaQueryListEvent('change', { matches })` so the handler applies — **which also persists** the system-derived theme on first visit.
3. Any later OS colour-scheme change overrides the user's chosen theme (including `amoledblack`).

Quirks: `ngOnDestroy` → `removeEventListener` uses a new `.bind(this)` so it never removes the listener (no practical impact for a root singleton). Falsy check means an empty-string stored value falls back to the default. Values are not validated (font size can be `""` or negative via typing).

---

## 6. Theme system (`src/app/shared/scss/`)

Applied by `AppComponent` setting the root `<div>` class to `settings.theme`. Global `styles.scss` imports `_themes.scss`, which emits one `.{name} { … }` block per theme via `@mixin theme(...)`. Component SCSS files import `_media` / `_theme_variables` for layout only; colours come from the mixin.

### `_media.scss`
| Variable | Query |
|---|---|
| `$mobile-only` | `only screen and (max-width: 768px)` |
| `$laptop-only` | `only screen and (min-width: 769px)` |
| `$tablet-only` | `only screen and (max-width: 1024px)` |

### Mixin parameters → resolved values

| Param | `default` (Day) | `night` | `amoledblack` |
|---|---|---|---|
| `body-background-color` (`.body-cover`) | `#fff` | `#37474F` | `#000` |
| `wrapper-background-color` | `#f5f5f5` | `#263238` | `#000` |
| `wrapper-mobile-background-color` | `#fff` | `#263238` | `#000` |
| `wrapper-color` (text) | `#000` | `rgba(255,255,255,0.7)` | `rgba(255,255,255,0.75)` |
| `item-a-color` | `#000` | `rgba(255,255,255,0.7)` | `rgba(255,255,255,0.75)` |
| `item-a-visited-color` | `#696969` | `#999` | `darken(rgba(255,255,255,0.75), 33%)` |
| `header-background-color` (also `.popup`) | `#b92b27` | `#263238` | `#000` |
| `subtext-color` | `#696969` | `#999` | `rgba(255,255,255,0.5)` |
| `secondary-link-color` | `#b92b27` | `#00c0ff` | `rgba(255,255,255,0.6)` |
| `logo-inner-color` | `#fff` | `#263238` | `#000` |
| `border` | `2px solid #b92b27` | `2px solid #00c0ff` | `rgba(255,255,255,0.6)` (colour only → effectively no border) |

### Selectors styled per theme
`.body-cover`, `.wrapper` (bg/colour, `a`, `a:visited`), `#header` (bg + bottom border), `.logo-inner`, `.nav a`, `#footer` (top border, links), `.subtext`, `.subtext-palm`, `.subtext-laptop`, `.domain`, `.meta`, `.deleted-meta` (+ nested `a`), `.popup`, `.item-header`, `.pollContent .pollBar`, `.loader` (+ `:before/:after`), `.job-header` (mobile), `.back-button` (mobile chevron borders), `.error-section .skull …` (head, crack, mouth, teeth), `.main-details .name/.right`.

Adding a theme requires: variables in `_theme_variables.scss`, an `@include theme(...)` in `_themes.scss`, and a radio in `SettingsComponent`.

### Global styles (`src/styles.scss`)
`html/body` 100% size, `body { margin: 0 }`, `pre { white-space: pre-wrap }`, and the `.app-loader` splash (logo centred, visible only while `app-root:empty`; white bg on mobile).

### Component SCSS sizes (layout ports)
| File | Lines |
|---|---|
| `item-details/item-details.component.scss` | 151 |
| `core/header/header.component.scss` | 149 |
| `shared/components/error-message/error-message.component.scss` | 115 |
| `shared/components/loader/loader.component.scss` | 109 |
| `feeds/feed/feed.component.scss` | 108 |
| `user/user.component.scss` | 89 |
| `item-details/comment/comment.component.scss` | 85 |
| `core/settings/settings.component.scss` | 74 |
| `feeds/item/item.component.scss` | 68 |
| `core/footer/footer.component.scss` | 23 |
| `app.component.scss` | ~25 |

Angular view encapsulation scopes these per component; theme rules are global and rely on descendant selectors crossing component boundaries. React port should keep theme CSS global and scope component CSS (CSS Modules or equivalent) without breaking theme selectors.

---

## 7. PWA configuration

### `ngsw-config.json` (Angular service worker, prod builds only — `angular.json` `serviceWorker: true`)
| Asset group | installMode | updateMode | Files |
|---|---|---|---|
| `app` | `prefetch` | (default = prefetch) | `/favicon.ico`, `/index.html`, `/*.css`, `/*.js`, `/manifest.webmanifest` |
| `assets` | `lazy` | `prefetch` | `/assets/**`, `/*.(eot\|svg\|cur\|jpg\|png\|webp\|gif\|otf\|ttf\|woff\|woff2\|ani)` |

- `index: /index.html` (navigation fallback for SPA routes)
- **No `dataGroups`**: API responses from `node-hnapi` are not cached by the SW, despite the offline hint in `ErrorMessageComponent`.

### `src/manifest.json`
| Field | Value |
|---|---|
| `name` / `short_name` | `Angular 2 HN` |
| `icons` | `assets/icons/android-chrome-{144,192,256,512}.png` (`image/png`) |
| `theme_color` | `#b92b27` |
| `background_color` | `#ffffff` |
| `display` | `standalone` |
| `orientation` | `portrait` |
| `start_url` | `./?utm_source=web_app_manifest` |

### `src/index.html` PWA / meta
- `<link rel="manifest" href="/manifest.json">` **and** `<link rel="manifest" href="manifest.webmanifest">` — `src/manifest.webmanifest` does not exist (listed in `angular.json` assets and ngsw `app` group anyway).
- Two `theme-color` metas: `#b92b27` and `#1976d2` (CLI default).
- MS tile (`mstile-150x150.png`, `browserconfig.xml`), Apple touch icons (60–180), `safari-pinned-tab.svg`, favicons 16/32, `apple-mobile-web-app-capable`.
- OG/Twitter tags reference `assets/images/logo-loading.png` (not present in `src/assets/images`).
- "skip to navigation" link (`#skip a` → `#content`).

### Build / deploy
- `angular.json` output: `dist/angular-hnpwa`; `firebase.json` hosting `public: "dist"` (path mismatch to verify in Phase 0 baseline build).
- `.travis.yml`: Node 6.9, restricted to the legacy default branch name (repo default is now `main`), `npm run build`, then `firebase deploy`.
- Prettier config in `package.json`: `singleQuote`, `tabWidth: 4`, `printWidth: 120`, `trailingComma: es5`.

---

## 8. Migration checklist (component-by-component)

Legend: each row is done when the React equivalent exists, matches the behaviour above, and has tests.

### Infrastructure
- [ ] React app scaffold (TypeScript, SCSS support), Prettier config carried over
- [ ] Router with route table from §3: `/` → `/news/1` redirect; `/:feed(news|newest|show|ask|jobs)/:page`; `/item/:id`, `/user/:id` lazy (`React.lazy` + `Suspense`); decide 404 behaviour
- [ ] `routerLinkActive` equivalent (`NavLink` active class `active`)
- [ ] GA pageview on route change using final (post-redirect) URL
- [ ] Settings state (context/store) with localStorage keys/defaults/serialization from §5 and `prefers-color-scheme` behaviour (decide: keep or fix "OS change overrides user choice" and "first visit persists theme")
- [ ] API client for `node-hnapi` (§4) with cancellation on unmount/param change (AbortController); poll aggregation without mutating emitted objects
- [ ] HTML sanitization for `content`, `about`, poll `content` (Angular sanitized these implicitly)
- [ ] Global theme CSS (`_media`, `_theme_variables`, `_themes`) + `styles.scss` splash loader
- [ ] PWA: manifest (fix missing `manifest.webmanifest` / duplicate links & theme-color), service worker with equivalent `app` (prefetch) / `assets` (lazy) caching and SPA navigation fallback; consider API runtime caching
- [ ] Hosting: Firebase SPA rewrite + correct `public` dir; CI update

### Components
| # | Angular | Selector | React target | Key behaviours to preserve | Done |
|---|---|---|---|---|---|
| 1 | `AppComponent` | `app-root` | `App` | theme class on root div, `.body-cover`, `.wrapper`, header/outlet/footer, GA pageviews | [ ] |
| 2 | `HeaderComponent` | `app-header` | `Header` | logo → `/news/1`, nav links + active class, scroll-to-top on click, cog toggles settings, renders `Settings` when open | [ ] |
| 3 | `FooterComponent` | `app-footer` | `Footer` | static GitHub link | [ ] |
| 4 | `SettingsComponent` | `app-settings` | `SettingsModal` | close ×, open-in-new-tab checkbox, 3 theme radios, font size (min 1) & list spacing (min 0) inputs, persistence | [ ] |
| 5 | `FeedComponent` | `app-feed` | `Feed` | feedType from route, page param, loader/error, jobs blurb, `<ol start>` numbering, Prev/More rules, scroll to top after load | [ ] |
| 6 | `ItemComponent` | `item` | `FeedItem` | `hasUrl` link logic, open-in-new-tab attrs, domain, mobile vs laptop subtext, job variant, font size & spacing from settings, comment-count text | [ ] |
| 7 | `ItemDetailsComponent` | `app-item-details` | `ItemDetails` | fetch by id, loader/error text, back button (history), mobile/laptop headers, poll bars, sanitized content, comment tree, scroll to top | [ ] |
| 8 | `CommentComponent` | `app-comment` | `Comment` (recursive) | collapse toggle `[-]/[+]` (children kept mounted/hidden), user link, deleted variant | [ ] |
| 9 | `UserComponent` | `app-user` | `UserProfile` | fetch by id, loader/error text, back button, id/karma/created, sanitized about | [ ] |
| 10 | `LoaderComponent` | `app-loader` | `Loader` | animated themed loader | [ ] |
| 11 | `ErrorMessageComponent` | `app-error-message` | `ErrorMessage` | CSS skull, `message` prop, offline hint text | [ ] |

### Services / pipes / models
| Angular | React target | Done |
|---|---|---|
| `HackerNewsAPIService` (`fetchFeed`, `fetchItemContent`, `fetchPollContent`, `fetchUser`) | `api/hnApi.ts` (+ hooks) | [ ] |
| `SettingsService` | `SettingsContext` / store + `useSettings()` | [ ] |
| `CommentPipe` | `formatCommentCount(n)` util | [ ] |
| Models `Story`, `Comment`, `User`, `PollResult`, `Settings`, `FeedType` | TS types (fix `time_ago` type, add `content`/`text`; decide on `crated_time` typo) | [ ] |

### Angular modules (no direct React equivalent — confirm nothing is lost)
| Module | Replacement | Done |
|---|---|---|
| `AppModule` (+ `ServiceWorkerModule`) | app entry + SW registration (prod only) | [ ] |
| `CoreModule` | `components/core/*` | [ ] |
| `ItemDetailsModule` (lazy) | lazy route chunk | [ ] |
| `UserModule` (lazy) | lazy route chunk | [ ] |
| `SharedComponentsModule` | `components/shared/*` | [ ] |
| `PipesModule` | `utils/*` | [ ] |

### Known Angular quirks to decide on (reproduce vs fix)
- [ ] `feedType !== 'new'` guard is dead code
- [ ] Feed keeps previous list (no loader) while next page loads; subscriptions leak
- [ ] Prev link logic depends on `listStart` set only on completion
- [ ] Settings number inputs only save on `keyup`
- [ ] OS colour-scheme change overrides explicit theme choice; first-visit theme is persisted
- [ ] AMOLED theme `border` param is colour-only (no visible borders)
- [ ] No wildcard route
- [ ] Missing `manifest.webmanifest` / `logo-loading.png`; duplicate manifest & theme-color tags
- [ ] Hard-coded API base URL (move to env config)
