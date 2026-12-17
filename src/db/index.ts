import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import { drizzle as drizzlePostgres } from 'drizzle-orm/postgres-js';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import postgres from 'postgres';
import * as schema from './schema';

/** Works with both drivers (postgres-js in production, PGlite in tests and e2e). */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export const MIGRATIONS_FOLDER = `${process.cwd()}/drizzle`;

/** `pglite:memory` or `pglite:./path` → embedded Postgres; anything else → postgres-js. */
export function createDb(url: string): Db {
  if (url.startsWith('pglite:')) {
    const target = url.slice('pglite:'.length);
    const client = target === 'memory' ? new PGlite() : new PGlite(target);
    return drizzlePglite(client, { schema }) as unknown as Db;
  }
  return drizzlePostgres(postgres(url, { prepare: false }), { schema }) as unknown as Db;
}

/** Applies migrations to an embedded (PGlite) database. */
export async function migratePgliteDb(db: Db, migrationsFolder = MIGRATIONS_FOLDER) {
  await migratePglite(db as unknown as Parameters<typeof migratePglite>[0], { migrationsFolder });
}

const globalForDb = globalThis as unknown as { __db?: Db; __dbReady?: Promise<void> };

/** Process-wide database. PGlite databases are migrated on first use. */
export async function getDb(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  if (!globalForDb.__db) {
    globalForDb.__db = createDb(url);
    globalForDb.__dbReady = url.startsWith('pglite:')
      ? migratePgliteDb(globalForDb.__db)
      : Promise.resolve();
  }
  await globalForDb.__dbReady;
  return globalForDb.__db;
}
