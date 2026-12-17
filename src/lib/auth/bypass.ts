/** Test-only sign-in via the `e2e_email` cookie. Allowed only against an embedded (pglite) test database. */
export const E2E_COOKIE = 'e2e_email';

export function isE2EBypass(): boolean {
  if (process.env.E2E_AUTH_BYPASS !== '1') return false;
  if (process.env.VERCEL_ENV === 'production' || !process.env.DATABASE_URL?.startsWith('pglite:')) {
    throw new Error('E2E_AUTH_BYPASS is only allowed with an embedded pglite database. Remove it from this environment.');
  }
  return true;
}
