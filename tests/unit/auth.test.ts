import { describe, expect, test } from 'vitest';
import { users } from '@/db/schema';
import { resolveSignIn } from '@/lib/auth/sign-in';
import { assertAdmin, type Actor } from '@/lib/auth/actor';
import { ForbiddenError } from '@/lib/errors';
import { createTestDb, makeUser } from '../helpers/db';

describe('resolveSignIn', () => {
  test('accepts an active invited user, case-insensitively', async () => {
    const db = await createTestDb();
    const u = await makeUser(db, { email: 'aiman@x.com', role: 'admin' });
    const res = await resolveSignIn(db, '  Aiman@X.com ');
    expect(res).toEqual({ ok: true, actor: { id: u.id, name: u.name, email: 'aiman@x.com', role: 'admin' } });
  });

  test('rejects uninvited and deactivated emails', async () => {
    const db = await createTestDb();
    await makeUser(db, { email: 'gone@x.com', active: false });
    expect(await resolveSignIn(db, 'stranger@x.com')).toEqual({ ok: false, reason: 'not_invited' });
    expect(await resolveSignIn(db, 'gone@x.com')).toEqual({ ok: false, reason: 'deactivated' });
    expect(await db.$count(users)).toBe(1);
  });
});

describe('assertAdmin', () => {
  test('throws ForbiddenError for members', () => {
    const member: Actor = { id: '1', name: 'M', email: 'm@x.com', role: 'member' };
    expect(() => assertAdmin(member)).toThrow(ForbiddenError);
    expect(() => assertAdmin({ ...member, role: 'admin' })).not.toThrow();
  });
});
