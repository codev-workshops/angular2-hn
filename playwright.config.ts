import type { PlaywrightTestConfig } from '@playwright/test';

// Playwright deps live in react-app/; run via `cd react-app && npm run test:e2e`.
const PORT = 4173;

const config: PlaywrightTestConfig = {
  testDir: './react-app/e2e',
  outputDir: './react-app/test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { outputFolder: './react-app/playwright-report', open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    cwd: './react-app',
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
};

export default config;
