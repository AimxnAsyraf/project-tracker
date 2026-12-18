import { getDb, type Db } from '@/db';
import type { Actor } from '@/lib/auth/actor';
import { requireActor } from '@/lib/auth/session';
import { toAppError } from '@/lib/db-errors';
import { AppError } from '@/lib/errors';

export type ActionResult<T = void> = { ok: true; data: T } | { ok: false; error: string };

/** Runs a service call as the signed-in user; AppErrors become `{ ok: false, error }` for the UI. */
export async function runAction<T>(fn: (db: Db, actor: Actor) => Promise<T>): Promise<ActionResult<T>> {
  const actor = await requireActor();
  const db = await getDb();
  try {
    return { ok: true, data: await fn(db, actor) };
  } catch (err) {
    if (err instanceof AppError) return { ok: false, error: err.message };
    const mapped = toAppError(err);
    if (mapped) return { ok: false, error: mapped.message };
    throw err;
  }
}

/** runAction, then revalidates the given paths on success. Returns no data, so it is always serialisable. */
export async function mutate(
  paths: string[],
  fn: (db: Db, actor: Actor) => Promise<unknown>,
): Promise<ActionResult<void>> {
  const { revalidatePath } = await import('next/cache');
  const result = await runAction(fn);
  if (!result.ok) return result;
  paths.forEach((p) => revalidatePath(p, 'layout'));
  return { ok: true, data: undefined };
}
