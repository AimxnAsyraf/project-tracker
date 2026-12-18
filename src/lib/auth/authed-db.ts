import { getDb, type Db } from '@/db';
import { requireActor } from './session';

/**
 * The database, for signed-in pages. Checks the team list first: pages must not rely on the (app) layout,
 * because Next can skip re-rendering a shared layout on client navigations and crafted requests.
 */
export async function getAuthedDb(): Promise<Db> {
  await requireActor();
  return getDb();
}
