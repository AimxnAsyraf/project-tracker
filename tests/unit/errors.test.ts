import { describe, expect, test } from 'vitest';
import { getProject } from '@/features/projects/service';
import { getDoc } from '@/features/docs/service';
import { getMeeting } from '@/features/meetings/service';
import { getClientOverview } from '@/features/clients/service';
import { updateTask } from '@/features/tasks/service';
import { toAppError } from '@/lib/db-errors';
import { ConflictError, NotFoundError, ValidationError } from '@/lib/errors';
import { users } from '@/db/schema';
import { createTestDb, makeTask } from '../helpers/db';
import { makeActor } from '../helpers/actors';

describe('malformed ids', () => {
  test('loaders treat a non-uuid id as not found', async () => {
    const db = await createTestDb();
    await expect(getProject(db, 'abc')).rejects.toThrow(NotFoundError);
    await expect(getDoc(db, 'abc')).rejects.toThrow(NotFoundError);
    await expect(getMeeting(db, 'abc')).rejects.toThrow(NotFoundError);
    await expect(getClientOverview(db, 'abc')).rejects.toThrow(NotFoundError);
  });
});

describe('toAppError', () => {
  test('turns a reference to a just-deleted record into a ValidationError', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const t = await makeTask(db);
    const err = await updateTask(db, m, t.id, { assigneeId: '00000000-0000-4000-8000-000000000000' }).catch((e) => e);
    expect(toAppError(err)).toBeInstanceOf(ValidationError);
    expect(toAppError(err)?.message).toMatch(/no longer exists/);
  });

  test('turns a unique violation into a ConflictError', async () => {
    const db = await createTestDb();
    await db.insert(users).values({ name: 'A', email: 'dup@x.com' });
    const err = await db.insert(users).values({ name: 'B', email: 'dup@x.com' }).catch((e) => e);
    expect(toAppError(err)).toBeInstanceOf(ConflictError);
  });

  test('leaves unrelated errors alone', () => {
    expect(toAppError(new Error('boom'))).toBeNull();
  });
});
