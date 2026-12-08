# Angular baseline — behavior notes

Captured on 2026-12-08 from `main` of `codev-workshops/angular2-hn` (Angular 9), served locally with
`NG_CLI_ANALYTICS=false npx ng serve --port 4200 --live-reload=false` under Node v14.21.3.
Screenshots and checks were driven by Playwright (headless Chrome, viewport 1280×800, `prefers-color-scheme: light`).
Content is live Hacker News data, so titles/points/comments will differ on re-capture; layout, structure and behavior are what this baseline fixes.

## Contents

| Path | What |
|---|---|
| `screenshots/<route>-<theme>.png` | 21 full-page screenshots: routes `news`, `newest`, `show`, `ask`, `jobs`, `item`, `user` × themes `default`, `night`, `amoled-black` |
| `screenshots/settings-dialog-default.png` | Settings dialog open, default values |
| `screenshots/settings-dialog-night.png` | Settings dialog right after picking **Night** |
| `screenshots/settings-dialog-modified.png` | Dialog after: new-tab on, font size 20, list spacing 10 |
| `screenshots/item-comment-collapsed-default.png` | Item page with first top-level comment collapsed |
| `api-requests.har` | HAR (default-theme pass only), filtered to `node-hnapi.herokuapp.com`, response bodies embedded (~70 KB) |
| `api-requests.json` | Every API request seen in all three theme passes (theme, page URL, method, URL, status, content type, bytes) |

## Sample IDs

| Kind | Value | Notes |
|---|---|---|
| Item | `50803268` — "Allstate CEO: widespread tech outage was 'necessary' and done 'intentionally'" | Picked from `news?page=1`: first `link` story with 15–80 comments. API `comments_count` = 52; 48 `<app-comment>` nodes rendered (13 top-level, 0 deleted). |
| User | `wglb` (author of the sample item) | **`/user/:id` is broken upstream** — see below. |

## Routes (`src/app/app.routes.ts`)

| URL | Component | Notes |
|---|---|---|
| `/` | redirect | `redirectTo: 'news/1'` (verified: `/` → `/news/1`) |
| `/news/:page` | `FeedComponent` | `data.feedType = 'news'` |
| `/newest/:page` | `FeedComponent` | `feedType = 'newest'` (header link text is "new") |
| `/show/:page` | `FeedComponent` | `feedType = 'show'` |
| `/ask/:page` | `FeedComponent` | `feedType = 'ask'` |
| `/jobs/:page` | `FeedComponent` | `feedType = 'jobs'`; shows the "These are jobs at startups that were funded by Y Combinator… Triplebyte" header paragraph and the list has no `list-margin` class |
| `/item/:id` | `ItemDetailsComponent` (lazy `ItemDetailsModule`) | Story header + recursive `<app-comment>` tree; polls fetch each option as `item/<id+i>` |
| `/user/:id` | `UserComponent` (lazy `UserModule`) | Shows id, karma (`★`), "Created …", `about` HTML |

There is no wildcard/404 route. Bare `/news` (no page) has no matching child route.

Header (all pages): logo → `/news/1`; nav `new` → `/newest/1`, `show` → `/show/1`, `ask` → `/ask/1`, `jobs` → `/jobs/1`; cog icon (`img.settings`) toggles the settings dialog. Header links also call `window.scrollTo(0,0)`.
Footer: "Show this project some ❤ on GitHub" (link to `https://github.com/hdjirdeh/angular2-hn`, `target=_blank`).

## API requests observed

Base URL: `https://node-hnapi.herokuapp.com` (hard-coded in `HackerNewsAPIService`). All calls are `GET` via `unfetch`, one request per route visit, no auth, no query params other than `page`.

| Route | Request | Status | Response |
|---|---|---|---|
| `/news/1` | `GET /news?page=1` | 200 | JSON array (30) of `{id, title, points, user, time, time_ago, comments_count, type, url, domain?}` |
| `/newest/1` | `GET /newest?page=1` | 200 | same shape |
| `/show/1` | `GET /show?page=1` | 200 | same shape |
| `/ask/1` | `GET /ask?page=1` | 200 | same shape (ask items have `url` like `item?id=…`, no `domain`) |
| `/jobs/1` | `GET /jobs?page=1` | 200 | same shape (`type: "job"`) |
| `/item/50803268` | `GET /item/50803268` | 200 | story object + `comments[]` of `{id, level, user, time, time_ago, content (HTML), comments[]}` (recursive) |
| `/user/wglb` | `GET /user/wglb` | **404** | `text/html` "Cannot GET /user/wglb" |
| `/news/2` (pagination) | `GET /news?page=2` | 200 | — |

### Known upstream breakage: user profiles

`node-hnapi.herokuapp.com/user/<id>` currently returns HTTP 404 HTML for every user tried (`wglb`, `pg`, `dang`). `res.json()` rejects, `lazyFetch` forwards the error, and `UserComponent` shows the shared error component: skull graphic, **"Could not load user wglb."**, and "If you are offline viewing, you'll need to visit this page with a network connection first before it can work offline." The `user-*.png` screenshots therefore show this error state, not a profile. The React port should keep this error state and may need a different user data source (e.g. the official `https://hacker-news.firebaseio.com/v0/user/<id>.json`) to show real profiles.

## Themes

Theme = class on the root wrapper `<div class="{{ settings.theme }}">` in `app.component.html`; SCSS mixin `theme(...)` in `src/app/shared/scss/_themes.scss` with colors in `_theme_variables.scss`.

| Theme (UI label) | Class / stored value | Body bg | Wrapper bg | Text | Secondary / links | Header bg | Border |
|---|---|---|---|---|---|---|---|
| Default | `default` | `#fff` | `#f5f5f5` | `#000` | `#b92b27` | `#b92b27` | `2px solid #b92b27` |
| Night | `night` | `#37474F` | `#263238` | `rgba(255,255,255,.7)` | `#00c0ff` | `#263238` | `2px solid #00c0ff` |
| Black (AMOLED) | `amoledblack` | `#000` | `#000` | `rgba(255,255,255,.75)` | `rgba(255,255,255,.6)` | `#000` | `rgba(255,255,255,.6)` |

Initial theme:
- If `localStorage.theme` exists, it is used.
- Otherwise `SettingsService` dispatches a synthetic `change` event for `(prefers-color-scheme: dark)` → `night` if dark, else `default`, **and writes it to `localStorage.theme`** (verified: fresh light context → `theme=default`; fresh dark context → `theme=night`).
- A live OS color-scheme change always overrides the theme (and writes it to localStorage), even if the user picked one.

Screenshots set `localStorage.theme` before the app boots; every capture verified the wrapper class matched.

## Pagination

- Feed pages show 30 items in `<ol start="{{(page-1)*30+1}}">` (page 1 → `start=1`, page 2 → `start=31`).
- `‹ Prev` (`a.prev`) shows when `listStart !== 1`; links to `/<feed>/<page-1>`.
- `More ›` (`a.more`) shows when the API returned exactly 30 items; links to `/<feed>/<page+1>`.
- Clicking More/Prev is a client-side route change that triggers a new `GET /<feed>?page=N` and `window.scrollTo(0,0)` when it completes.

| Page | `ol start` | Prev href | More href |
|---|---|---|---|
| `/news/1` | 1 | — | `/news/2` |
| `/news/2` (via More, or loaded directly) | 31 | `/news/1` | `/news/3` |
| `/newest/1` | 1 | — | `/newest/2` |
| `/show/1` | 1 | — | `/show/2` |
| `/ask/1` | 1 | — | `/ask/2` |
| `/jobs/1` | 1 | — | `/jobs/2` (jobs returned 30 items at capture time) |

Feed item (`<item>`): title link (external `url`, or `/item/:id` when no URL), `(domain)`, "N points by <user>", `time_ago`, "| N comments" link to `/item/:id`. Comment count text uses `CommentPipe`: `0` → "discuss", `1` → "1 comment", `n` → "n comments". Jobs hide points/user/comments.

## Settings dialog

Opened by clicking the header cog (`toggleSettings()` flips `settings.showSettings`; `<app-settings>` is rendered with `*ngIf`). Markup: `#popup1.overlay > .popup` with `<h1>Settings</h1>`, an `×` close button (`span.close`), and three sections. While open, the overlay covers the page (including the cog), so closing is via `×`. Changes apply immediately (no Save button) and persist in `localStorage`.

| Section | Field (label) | Input | Options / constraints | Default | localStorage key | Value format | Effect |
|---|---|---|---|---|---|---|---|
| Links | "Open links in a new tab" | `checkbox` (`change`) | on/off | `false` | `openLinkInNewTab` | `"true"` / `"false"` (JSON) | Story title links (feed + item page) get `target="_blank" rel="noopener"` |
| Select a theme | "Default" / "Night" / "Black (AMOLED)" | `radio` `name="theme"` (`click`) | `default`, `night`, `amoledblack` | system-preference based (see Themes) | `theme` | plain string | Root wrapper class changes immediately |
| Change Font | "Font size:" | `number`, `min=1` (`keyup`) | any number | `"16"` | `titleFontSize` | plain string | Feed title `style="font-size: <n>px"` |
| Change Font | "List spacing:" | `number`, `min=0` (`keyup`) | any number | `"0"` | `listSpacing` | plain string | Feed item wrapper `style="margin-bottom: <n>px"` |

Notes:
- Number inputs update only on `keyup` (typing), not on spinner clicks/`change`.
- Font size / list spacing apply to feed lists only, not the item-details page.
- The two number inputs also have `name="theme"` (template quirk; harmless since they are not radios).
- Verified after reload: `theme`, `openLinkInNewTab`, `titleFontSize`, `listSpacing` all persist (title `style="font-size: 20px;"`, `target="_blank"`).

## Comment collapse / expand (`CommentComponent`)

Each non-deleted comment renders:

```html
<div class="meta [meta-collapse]">
  <span class="collapse">[-]</span>   <!-- "[+]" when collapsed -->
  <a href="/user/<user>">user</a>
  <span class="time">time_ago</span>
</div>
<div class="comment-tree">            <!-- margin-left: 24px (8px on tablet) -->
  <div [hidden]="collapse">
    <p class="comment-text" [innerHTML]="content"></p>
    <ul class="subtree"><li><app-comment …></li>…</ul>
  </div>
</div>
```

Clicking the `[-]` / `[+]` toggle (`span.collapse`, `cursor: pointer`, 13px, letter-spacing 2px) flips the component's local `collapse` flag:

| State | Toggle text | `.meta` classes | `.meta` margin-bottom | Inner div | Visible descendants (sample: 1st top-level comment) |
|---|---|---|---|---|---|
| Expanded (initial) | `[-]` | `meta` | 8px | no `hidden` attr, `display: block` | 10 of 10 |
| Collapsed | `[+]` | `meta meta-collapse` | 20px | `hidden` attr, `display: none` | 0 of 10 |
| Re-expanded | `[-]` | `meta` | 8px | visible | 10 of 10 |

- Collapsing hides the comment's own text **and** all replies; the author link and time stay visible.
- State is per comment and independent: a collapsed nested reply stays collapsed after its parent is collapsed and re-expanded (child components are hidden, not destroyed).
- State is not persisted: every comment is expanded after reload/navigation.
- Deleted comments render `<div class="deleted-meta"><span class="collapse">[deleted]</span> | Comment Deleted</div>` with no toggle and no children.
- Comment `content` is rendered as raw HTML (`innerHTML`).

## Item page

- Desktop (`.laptop`): title link (+ `(domain)`), "N points by <user> | time_ago | N comments".
- Mobile (`.mobile.item-header`): back button (`Location.back()`) + title.
- `item.content` (Ask/self text) rendered via `innerHTML` in `p.subject`.
- Polls: each option is fetched as `/item/<story.id + i>`, rendered with a bar whose width is `points / poll_votes_count * 100%`.
- Loading state: `<app-loader>`; error state: `<app-error-message>` with "Could not load item comments."; feed pages use "Could not load <feedType> stories."
