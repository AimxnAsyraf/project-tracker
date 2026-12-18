'use server';

import type { Role } from '@/db/schema';
import { mutate } from '@/lib/action';
import { inviteUser, setUserActive, setUserRole } from './service';

export async function inviteUserAction(input: { email: string; name: string; role: Role }) {
  return mutate(['/admin/users'], (db, actor) => inviteUser(db, actor, input));
}

export async function setUserRoleAction(userId: string, role: Role) {
  return mutate(['/admin/users'], (db, actor) => setUserRole(db, actor, userId, role));
}

export async function setUserActiveAction(userId: string, active: boolean) {
  return mutate(['/admin/users'], (db, actor) => setUserActive(db, actor, userId, active));
}
