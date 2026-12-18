import { describe, expect, test } from 'vitest';
import { createDoc, deleteDoc, getDoc, listDocs, updateDoc } from '@/features/docs/service';
import { ForbiddenError, ValidationError } from '@/lib/errors';
import { createTestDb, makeClient, makeProject } from '../helpers/db';
import { makeActor } from '../helpers/actors';

describe('docs service', () => {
  test('doc with both project and client is rejected', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const c = await makeClient(db);
    const p = await makeProject(db, { clientId: c.id });
    await expect(createDoc(db, m, { title: 'Brief', projectId: p.id, clientId: c.id })).rejects.toThrow(
      'A doc belongs to a project, a client, or neither — not both.',
    );
    await expect(createDoc(db, m, { title: '  ' })).rejects.toThrow(ValidationError);
    const d = await createDoc(db, m, { title: 'Brief', projectId: p.id });
    await expect(updateDoc(db, m, d.id, { clientId: c.id })).rejects.toThrow(ValidationError);
  });

  test('listDocs filters by owner and companyOnly', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const c = await makeClient(db, { name: 'Acme' });
    const p = await makeProject(db, { name: 'Site' });
    await createDoc(db, m, { title: 'SOP' });
    await createDoc(db, m, { title: 'Client brief', clientId: c.id });
    await createDoc(db, m, { title: 'Spec', projectId: p.id });
    expect((await listDocs(db, { companyOnly: true })).map((d) => d.title)).toEqual(['SOP']);
    const [clientDoc] = await listDocs(db, { clientId: c.id });
    expect(clientDoc).toMatchObject({ title: 'Client brief', owner: { kind: 'client', id: c.id, name: 'Acme' }, createdByName: m.name });
    expect((await listDocs(db, { projectId: p.id }))[0].owner).toEqual({ kind: 'project', id: p.id, name: 'Site' });
    expect((await listDocs(db, {})).length).toBe(3);
  });

  test('listDocs title search is case-insensitive', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    await createDoc(db, m, { title: 'Brand Guidelines' });
    await createDoc(db, m, { title: 'Onboarding' });
    expect((await listDocs(db, { q: 'brand' })).map((d) => d.title)).toEqual(['Brand Guidelines']);
  });

  test('search treats % and _ literally', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    await createDoc(db, m, { title: '100% done' });
    await createDoc(db, m, { title: '1000 words' });
    await createDoc(db, m, { title: 'file_name' });
    await createDoc(db, m, { title: 'filename' });
    expect((await listDocs(db, { q: '0%' })).map((d) => d.title)).toEqual(['100% done']);
    expect((await listDocs(db, { q: 'e_n' })).map((d) => d.title)).toEqual(['file_name']);
  });

  test('updateDoc saves content and moves updatedAt forward', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const d = await createDoc(db, m, { title: 'Brief' });
    const content = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] }] };
    await new Promise((r) => setTimeout(r, 5));
    const u = await updateDoc(db, m, d.id, { title: 'Brief v2', content });
    expect(u.updatedAt.getTime()).toBeGreaterThan(d.updatedAt.getTime());
    expect((await getDoc(db, d.id)).content).toEqual(content);
  });

  test('member cannot delete a doc', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const d = await createDoc(db, m, { title: 'Brief' });
    await expect(deleteDoc(db, m, d.id)).rejects.toThrow(ForbiddenError);
  });
});
