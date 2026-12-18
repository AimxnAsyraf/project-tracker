import type { Db } from '@/db';
import type { Actor } from '@/lib/auth/actor';
import { makeUser } from './db';

export async function makeActor(db: Db, role: 'admin' | 'member' = 'member'): Promise<Actor> {
  const u = await makeUser(db, { role });
  return { id: u.id, name: u.name, email: u.email, role: u.role };
}
