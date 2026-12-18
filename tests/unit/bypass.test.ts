import { afterEach, describe, expect, test, vi } from 'vitest';
import { isE2EBypass } from '@/lib/auth/bypass';

afterEach(() => vi.unstubAllEnvs());

describe('E2E auth bypass', () => {
  test('is off unless explicitly enabled', () => {
    vi.stubEnv('E2E_AUTH_BYPASS', '');
    expect(isE2EBypass()).toBe(false);
  });
  test('works only with an embedded test database', () => {
    vi.stubEnv('E2E_AUTH_BYPASS', '1');
    vi.stubEnv('DATABASE_URL', 'pglite:./.e2e-db');
    expect(isE2EBypass()).toBe(true);
  });
  test('refuses to run against a real database, on any host', () => {
    vi.stubEnv('E2E_AUTH_BYPASS', '1');
    vi.stubEnv('VERCEL_ENV', 'preview');
    vi.stubEnv('DATABASE_URL', 'postgresql://user:pw@db.example.com:6543/postgres');
    expect(() => isE2EBypass()).toThrow(/E2E_AUTH_BYPASS/);
  });
});
