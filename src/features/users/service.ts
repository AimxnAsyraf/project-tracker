import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '@/db';
import { users, type Role, type User } from '@/db/schema';
import { assertAdmin, type Actor } from '@/lib/auth/actor';
import { normaliseEmail } from '@/lib/auth/sign-in';
import { ConflictError, NotFoundError, ValidationError } from '@/lib/errors';
import { parse } from '@/lib/validate';

const inviteSchema = z.object({
  email: z.string().transform(normaliseEmail).pipe(z.string().email('Enter a valid email address.')),
  name: z.string().trim().min(1, 'Name is required.').max(120, 'Name is too long.'),
  role: z.enum(['admin', 'member']),
});

export async function listUsers(db: Db): Promise<User[]> {
  return db.select().from(users).orderBy(asc(users.name));
}

export async function inviteUser(
  db: Db,
  actor: Actor,
  input: { email: string; name: string; role: Role },
): Promise<User> {
  assertAdmin(actor);
  const data = parse(inviteSchema, input);
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, data.email));
  if (existing) throw new ConflictError('That email is already on the team.');
  const [row] = await db.insert(users).values(data).returning();
  return row;
}

async function updateUser(db: Db, userId: string, patch: Partial<Pick<User, 'role' | 'active'>>) {
  const [row] = await db.update(users).set(patch).where(eq(users.id, userId)).returning();
  if (!row) throw new NotFoundError('User not found.');
  return row;
}

export async function setUserRole(db: Db, actor: Actor, userId: string, role: Role): Promise<User> {
  assertAdmin(actor);
  if (userId === actor.id && role !== 'admin') {
    throw new ValidationError("You can't remove your own admin access.");
  }
  return updateUser(db, userId, { role });
}

export async function setUserActive(db: Db, actor: Actor, userId: string, active: boolean): Promise<User> {
  assertAdmin(actor);
  if (userId === actor.id && !active) {
    throw new ValidationError("You can't remove your own admin access.");
  }
  return updateUser(db, userId, { active });
}
