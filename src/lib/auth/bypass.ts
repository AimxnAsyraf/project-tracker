/** Test-only sign-in via the `e2e_email` cookie. Refuses to run in production. */
export const E2E_COOKIE = 'e2e_email';

export function isE2EBypass(): boolean {
  if (process.env.E2E_AUTH_BYPASS !== '1') return false;
  if (process.env.VERCEL_ENV === 'production') {
    throw new Error('E2E_AUTH_BYPASS must never be enabled in production.');
  }
  return true;
}
