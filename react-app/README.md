# angular2-hn React app (migration scaffold)

Vite + React 18 + TypeScript. Placeholder routes mirror `src/app/app.routes.ts`.

```bash
cd react-app
npm install
npx playwright install chromium   # first time only
npm run dev        # http://localhost:5173
npm run build
npm run preview    # http://localhost:4173
npm run test:e2e   # builds + previews automatically via Playwright webServer
```

The Playwright config lives at the repo root (`playwright.config.ts`), but `@playwright/test`
is installed in `react-app/` (the root `package.json` belongs to the Angular app). From the repo root use:

```bash
npx --prefix react-app playwright test
```

A bare `npx playwright test` at the repo root downloads a second copy of Playwright and fails with
"No tests found", because the spec imports `@playwright/test` from `react-app/node_modules`.
