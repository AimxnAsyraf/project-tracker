import { describe, expect, test } from 'vitest';
import { inviteUser, listUsers, setUserActive, setUserRole } from '@/features/users/service';
import { ConflictError, ForbiddenError, ValidationError } from '@/lib/errors';
import type { Actor } from '@/lib/auth/actor';
import { createTestDb, makeUser } from '../helpers/db';

const asActor = (u: { id: string; name: string; email: string; role: 'admin' | 'member' }): Actor => ({
  id: u.id, name: u.name, email: u.email, role: u.role,
});

describe('users service', () => {
  test('admin invites a user with a normalised email', async () => {
    const db = await createTestDb();
    const admin = asActor(await makeUser(db, { role: 'admin' }));
    const u = await inviteUser(db, admin, { email: ' New@Agency.com ', name: 'New Person', role: 'member' });
    expect(u.email).toBe('new@agency.com');
    expect((await listUsers(db)).map((x) => x.email)).toContain('new@agency.com');
  });

  test('member cannot invite, change roles, or deactivate', async () => {
    const db = await createTestDb();
    const member = asActor(await makeUser(db));
    const other = await makeUser(db);
    await expect(inviteUser(db, member, { email: 'a@b.com', name: 'A', role: 'member' })).rejects.toThrow(ForbiddenError);
    await expect(setUserRole(db, member, other.id, 'admin')).rejects.toThrow(ForbiddenError);
    await expect(setUserActive(db, member, other.id, false)).rejects.toThrow(ForbiddenError);
  });

  test('admin cannot demote or deactivate themselves', async () => {
    const db = await createTestDb();
    const admin = asActor(await makeUser(db, { role: 'admin' }));
    await expect(setUserRole(db, admin, admin.id, 'member')).rejects.toThrow(ValidationError);
    await expect(setUserActive(db, admin, admin.id, false)).rejects.toThrow(ValidationError);
  });

  test('inviteUser rejects a duplicate email', async () => {
    const db = await createTestDb();
    const admin = asActor(await makeUser(db, { role: 'admin', email: 'boss@x.com' }));
    await expect(inviteUser(db, admin, { email: 'BOSS@x.com', name: 'Dup', role: 'member' })).rejects.toThrow(ConflictError);
  });

  test('admin can promote and deactivate another user', async () => {
    const db = await createTestDb();
    const admin = asActor(await makeUser(db, { role: 'admin' }));
    const other = await makeUser(db);
    expect((await setUserRole(db, admin, other.id, 'admin')).role).toBe('admin');
    expect((await setUserActive(db, admin, other.id, false)).active).toBe(false);
  });
});
