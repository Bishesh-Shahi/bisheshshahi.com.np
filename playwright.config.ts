import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  // The hero tests software-render WebGL; more workers than this starve each other of CPU and cause timing flakes
  workers: 4,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4321', trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: /drafts\.spec\.ts$/ },
    // Post features are tested on the drafts build (production has no published posts yet)
    { name: 'drafts', use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:4322' }, testMatch: /drafts\.spec\.ts$/ },
  ],
  webServer: [
    {
      command: 'npm run preview -- --port 4321',
      url: 'http://localhost:4321',
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      // builds dist-drafts/ (drafts included) and serves it
      command: 'node scripts/preview-drafts.mjs',
      url: 'http://localhost:4322/blog',
      reuseExistingServer: !process.env.CI,
      timeout: 240_000,
    },
  ],
});
