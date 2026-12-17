import { describe, expect, test } from 'vitest';
import { contacts } from '@/db/schema';
import {
  addContact, createClient, deleteClient, deleteContact, getClientOverview, listClients, updateClient,
} from '@/features/clients/service';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '@/lib/errors';
import { createTestDb, makeProject } from '../helpers/db';
import { makeActor } from '../helpers/actors';

describe('clients service', () => {
  test('createClient trims and validates name', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    expect((await createClient(db, m, { name: '  Acme  ' })).name).toBe('Acme');
    await expect(createClient(db, m, { name: '   ' })).rejects.toThrow(ValidationError);
    await expect(createClient(db, m, { name: 'x'.repeat(121) })).rejects.toThrow(ValidationError);
  });

  test('updateClient changes name and notes', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const c = await createClient(db, m, { name: 'Acme' });
    const u = await updateClient(db, m, c.id, { name: 'Acme Co', notes: 'Pays on time' });
    expect(u).toMatchObject({ name: 'Acme Co', notes: 'Pays on time' });
  });

  test('deleteClient refuses while projects exist', async () => {
    const db = await createTestDb();
    const admin = await makeActor(db, 'admin');
    const c = await createClient(db, admin, { name: 'Acme' });
    for (let i = 0; i < 3; i++) await makeProject(db, { clientId: c.id });
    await expect(deleteClient(db, admin, c.id)).rejects.toThrow(
      new ConflictError("Remove or reassign this client's 3 projects first."),
    );
    const one = await createClient(db, admin, { name: 'Solo' });
    await makeProject(db, { clientId: one.id });
    await expect(deleteClient(db, admin, one.id)).rejects.toThrow("Remove or reassign this client's 1 project first.");
  });

  test('deleteClient cascades contacts when no projects', async () => {
    const db = await createTestDb();
    const admin = await makeActor(db, 'admin');
    const c = await createClient(db, admin, { name: 'Acme' });
    await addContact(db, admin, c.id, { name: 'Sara' });
    await deleteClient(db, admin, c.id);
    expect(await db.$count(contacts)).toBe(0);
    await expect(getClientOverview(db, c.id)).rejects.toThrow(NotFoundError);
  });

  test('member cannot delete a client or contact', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const c = await createClient(db, m, { name: 'Acme' });
    const ct = await addContact(db, m, c.id, { name: 'Sara' });
    await expect(deleteClient(db, m, c.id)).rejects.toThrow(ForbiddenError);
    await expect(deleteContact(db, m, ct.id)).rejects.toThrow(ForbiddenError);
  });

  test('addContact rejects an invalid email', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const c = await createClient(db, m, { name: 'Acme' });
    await expect(addContact(db, m, c.id, { name: 'Sara', email: 'not-an-email' })).rejects.toThrow(ValidationError);
    const ok = await addContact(db, m, c.id, { name: 'Sara', email: 'sara@acme.com', role: 'CMO', phone: '' });
    expect(ok).toMatchObject({ email: 'sara@acme.com', role: 'CMO', phone: null });
  });

  test('listClients counts active projects', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const b = await createClient(db, m, { name: 'Beta' });
    const a = await createClient(db, m, { name: 'Acme' });
    await makeProject(db, { clientId: a.id });
    await makeProject(db, { clientId: a.id, status: 'completed' });
    const rows = await listClients(db);
    expect(rows.map((r) => r.name)).toEqual(['Acme', 'Beta']);
    expect(rows[0]).toMatchObject({ id: a.id, projectCount: 2, activeProjectCount: 1 });
    expect(rows[1]).toMatchObject({ id: b.id, projectCount: 0, activeProjectCount: 0 });
  });
});

describe('client overview', () => {
  test("getClientOverview includes the client's meetings and docs", async () => {
    const { createMeeting } = await import('@/features/meetings/service');
    const { createDoc } = await import('@/features/docs/service');
    const db = await createTestDb();
    const m = await makeActor(db);
    const c = await createClient(db, m, { name: 'Acme' });
    const other = await createClient(db, m, { name: 'Beta' });
    const base = { attendeeUserIds: [], attendeeContactIds: [] };
    await createMeeting(db, m, { ...base, title: 'Older', startsAt: '2026-01-01T00:00:00Z', clientId: c.id });
    await createMeeting(db, m, { ...base, title: 'Newer', startsAt: '2027-01-01T00:00:00Z', clientId: c.id });
    await createMeeting(db, m, { ...base, title: 'Not theirs', startsAt: '2027-01-01T00:00:00Z', clientId: other.id });
    await createDoc(db, m, { title: 'Brief', clientId: c.id });
    await createDoc(db, m, { title: 'SOP' });
    const overview = await getClientOverview(db, c.id);
    expect(overview.meetings.map((x) => x.title)).toEqual(['Newer', 'Older']);
    expect(overview.docs.map((x) => x.title)).toEqual(['Brief']);
  });
});
