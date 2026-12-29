import { defineConfig, devices } from '@playwright/test';

/**
 * Runs the production web build, the compiled API, PostgreSQL and a local SMTP sink together.
 * E2E_DATABASE_URL must name a disposable database containing "e2e"; it is wiped on every run.
 * Set PLAYWRIGHT_CHANNEL=chrome to use an installed Chrome instead of Playwright's Chromium.
 */
const databaseUrl = process.env.E2E_DATABASE_URL;
if (!databaseUrl)
  throw new Error('Set E2E_DATABASE_URL to a disposable database, e.g. .../paperly_e2e');

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  forbidOnly: Boolean(process.env.CI),
  workers: 2,
  timeout: 45_000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:3100',
    channel: process.env.PLAYWRIGHT_CHANNEL,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'journeys', testMatch: 'journeys.spec.ts', use: devices['Desktop Chrome'] },
    { name: 'pages', testMatch: 'pages.spec.ts', use: devices['Desktop Chrome'] },
  ],
  webServer: [
    { command: 'node e2e/smtp-sink.mjs', url: 'http://127.0.0.1:4125/messages' },
    {
      command: 'node e2e/start-api.mjs',
      url: 'http://127.0.0.1:4100/api/health/ready',
      timeout: 60_000,
      env: { E2E_DATABASE_URL: databaseUrl },
    },
    { command: 'node e2e/start-web.mjs', url: 'http://localhost:3100/about', timeout: 180_000 },
  ],
});
