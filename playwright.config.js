import { defineConfig, devices } from '@playwright/test';

const PORT = 5174;

/** To test a site that is already published: BASE_URL=https://… npm run test:e2e */
const { BASE_URL } = process.env;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    // The final slash matters: './' is the page itself, also when it is not at the root.
    baseURL: BASE_URL ?? `http://localhost:${PORT}/`,
    locale: 'es-MX',
    timezoneId: 'America/Mexico_City',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'safari', use: { ...devices['Desktop Safari'] } },
    { name: 'iphone', use: { ...devices['iPhone 15'] } },
  ],
  webServer: BASE_URL
    ? undefined
    : {
        command: `python3 -m http.server ${PORT} --directory src`,
        port: PORT,
        reuseExistingServer: !process.env.CI,
        stderr: 'ignore', // one line per request
      },
});
