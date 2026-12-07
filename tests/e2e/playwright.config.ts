import path from 'node:path';
import {defineConfig} from '@playwright/test';

// Story tests (pages/<page>/*.e2e.ts) on the desktop and mobile displays; a story for one display only has the tag
// @desktop-only or @mobile-only. Against a site other than local (URL): only 2 parallel runs, so we do not load it.
// Locally Playwright starts its own Vite on port 5273 whose /api proxy goes to backend-e2e (make e2e starts it).
// It never reuses a running server: on a busy port the run fails instead of testing another checkout's code.
const port = 5273;

export default defineConfig({
  retries: 0,
  forbidOnly: true,
  workers: process.env.URL ? 2 : undefined,
  reporter: 'line',
  use: {
    baseURL: process.env.URL || `http://localhost:${port}`,
    ignoreHTTPSErrors: true,
    screenshot: 'only-on-failure',
  },
  webServer: process.env.URL
    ? undefined
    : {
        command: `npm start -- --port ${port} --strictPort`,
        cwd: path.resolve(__dirname, '../..'),
        url: `http://localhost:${port}`,
        env: {BACKEND_PORT: process.env.BACKEND_E2E_PORT || '8280'},
        reuseExistingServer: false,
      },
  projects: [
    {
      name: 'desktop',
      testMatch: 'pages/**/*.e2e.ts',
      grepInvert: /@mobile-only/,
      use: {viewport: {width: 1440, height: 900}},
    },
    {
      name: 'mobile',
      testMatch: 'pages/**/*.e2e.ts',
      grepInvert: /@desktop-only/,
      use: {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true},
    },
  ],
});
