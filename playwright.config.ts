import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';

// Cloud dev containers ship a preinstalled Chromium; use it when present.
const preinstalled = '/opt/pw-browsers/chromium';
const executablePath = existsSync(preinstalled) ? preinstalled : undefined;

export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: 'http://localhost:3100',
    launchOptions: { executablePath },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'pnpm build && pnpm start -p 3100',
    url: 'http://localhost:3100/login',
    timeout: 300_000,
    reuseExistingServer: false,
    env: { DATABASE_URL: 'pglite:./.e2e-db', E2E_AUTH_BYPASS: '1', NEXT_PUBLIC_SUPABASE_URL: 'http://localhost:54321', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'e2e' },
  },
});
