import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';

// Cloud dev containers ship a preinstalled Chromium; use it when present.
const preinstalled = '/opt/pw-browsers/chromium';
const executablePath = existsSync(preinstalled) ? preinstalled : undefined;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: 'http://localhost:3100',
    launchOptions: { executablePath },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // Fresh embedded database each run, seeded before the server opens it (PGlite allows one process at a time).
    command: 'rm -rf .e2e-db && pnpm db:seed && pnpm build && pnpm start -p 3100',
    url: 'http://localhost:3100/login',
    timeout: 300_000,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: 'pglite:./.e2e-db',
      E2E_AUTH_BYPASS: '1',
      SEED_ADMIN_EMAIL: 'e2e@example.com',
      SEED_ADMIN_NAME: 'E2E Admin',
      NEXT_PUBLIC_SUPABASE_URL: 'http://localhost:54321',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'e2e',
    },
  },
});
