import { createDb, migratePgliteDb, type Db } from '@/db';
import { clients, projects, tasks, users } from '@/db/schema';
import { max, and, eq } from 'drizzle-orm';

export async function createTestDb(): Promise<Db> {
  const db = createDb('pglite:memory');
  await migratePgliteDb(db);
  return db;
}

let seq = 0;
const next = () => ++seq;

export async function makeUser(db: Db, overrides: Partial<typeof users.$inferInsert> = {}) {
  const n = next();
  const [row] = await db
    .insert(users)
    .values({ name: `User ${n}`, email: `user${n}@example.com`, role: 'member', active: true, ...overrides })
    .returning();
  return row;
}

export async function makeClient(db: Db, overrides: Partial<typeof clients.$inferInsert> = {}) {
  const [row] = await db.insert(clients).values({ name: `Client ${next()}`, ...overrides }).returning();
  return row;
}

export async function makeProject(db: Db, overrides: Partial<typeof projects.$inferInsert> = {}) {
  const clientId = overrides.clientId ?? (await makeClient(db)).id;
  const [row] = await db
    .insert(projects)
    .values({ name: `Project ${next()}`, ...overrides, clientId })
    .returning();
  return row;
}

export async function makeTask(db: Db, overrides: Partial<typeof tasks.$inferInsert> = {}) {
  const projectId = overrides.projectId ?? (await makeProject(db)).id;
  const status = overrides.status ?? 'todo';
  const [{ m }] = await db
    .select({ m: max(tasks.position) })
    .from(tasks)
    .where(and(eq(tasks.projectId, projectId), eq(tasks.status, status)));
  const [row] = await db
    .insert(tasks)
    .values({ title: `Task ${next()}`, position: (m ?? -1) + 1, ...overrides, projectId, status })
    .returning();
  return row;
}
