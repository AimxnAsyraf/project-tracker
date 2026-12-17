import { createDb, migratePgliteDb } from '../src/db';
import { projectTypes, users } from '../src/db/schema';

const PROJECT_TYPES = ['Website', 'Branding', 'App', 'Campaign'];

/** Idempotent: adds the default project types and the first admin (SEED_ADMIN_EMAIL / SEED_ADMIN_NAME). */
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const db = createDb(url);
  if (url.startsWith('pglite:')) await migratePgliteDb(db);

  await db.insert(projectTypes).values(PROJECT_TYPES.map((name) => ({ name }))).onConflictDoNothing();

  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  if (email) {
    const name = process.env.SEED_ADMIN_NAME?.trim() || email.split('@')[0];
    await db.insert(users).values({ email, name, role: 'admin' }).onConflictDoNothing();
    console.log(`Admin ready: ${email}`);
  }
  console.log('Seed complete.');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
