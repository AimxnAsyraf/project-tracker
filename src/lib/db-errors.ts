import { AppError, ConflictError, NotFoundError, ValidationError } from '@/lib/errors';

/** Postgres error code, whether thrown directly or wrapped by Drizzle (`cause`). */
function pgCode(err: unknown): string | undefined {
  for (let e = err as { code?: unknown; cause?: unknown } | undefined, i = 0; e && i < 4; e = e.cause as typeof e, i++) {
    if (typeof e.code === 'string' && /^[0-9A-Z]{5}$/.test(e.code)) return e.code;
  }
  return undefined;
}

/** Maps database constraint errors (usually from stale screens) to messages the user can act on. */
export function toAppError(err: unknown): AppError | null {
  switch (pgCode(err)) {
    case '23503':
      return new ValidationError('Something you picked no longer exists. Refresh the page and try again.');
    case '23505':
      return new ConflictError('That already exists.');
    case '22P02':
      return new NotFoundError('Not found.');
    default:
      return null;
  }
}
