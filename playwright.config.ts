import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const base = process.env.PUBLIC_PATH || '/liamsarsfielddev/';

// These run against the built site, so run `yarn build` first with the same PUBLIC_PATH.
export default defineConfig({
  testDir: 'tests',
  forbidOnly: Boolean(process.env.CI),
  // The ship is drawn by the processor on a machine without a graphics chip, and takes all of it.
  workers: 1,
  timeout: 60_000,
  use: { baseURL: `http://localhost:${PORT}${base}` },
  webServer: {
    command: `yarn preview --port ${PORT} --strictPort`,
    port: PORT,
    reuseExistingServer: false,
  },
  projects: [
    {
      name: 'chrome',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1000, height: 620 } },
    },
    {
      name: 'firefox',
      testMatch: 'pages.spec.ts',
      use: { ...devices['Desktop Firefox'], viewport: { width: 1000, height: 620 } },
    },
    {
      name: 'webkit',
      testMatch: 'pages.spec.ts',
      use: { ...devices['Desktop Safari'], viewport: { width: 1000, height: 620 } },
    },
  ],
});
