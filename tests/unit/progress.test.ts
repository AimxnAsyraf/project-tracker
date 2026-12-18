import { describe, expect, test } from 'vitest';
import { computeProgress, listProjectCards } from '@/features/projects/progress';
import { projectTypes } from '@/db/schema';
import { createTestDb, makeClient, makeProject, makeTask, makeUser } from '../helpers/db';

describe('computeProgress', () => {
  test('returns 0 when there are no tasks', () => {
    expect(computeProgress(0, 0)).toBe(0);
  });
  test('rounds (1 of 3 → 33)', () => {
    expect(computeProgress(1, 3)).toBe(33);
    expect(computeProgress(2, 3)).toBe(67);
    expect(computeProgress(4, 4)).toBe(100);
  });
});

describe('listProjectCards', () => {
  test('hides archived unless filtered', async () => {
    const db = await createTestDb();
    await makeProject(db, { name: 'Live' });
    await makeProject(db, { name: 'Old', status: 'archived' });
    expect((await listProjectCards(db, {})).map((p) => p.name)).toEqual(['Live']);
    expect((await listProjectCards(db, { status: 'archived' })).map((p) => p.name)).toEqual(['Old']);
  });

  test('filters by client, type, lead', async () => {
    const db = await createTestDb();
    const acme = await makeClient(db, { name: 'Acme' });
    const [web] = await db.insert(projectTypes).values({ name: 'Website' }).returning();
    const lead = await makeUser(db, { name: 'Lina' });
    await makeProject(db, { name: 'A', clientId: acme.id, typeId: web.id, leadId: lead.id });
    await makeProject(db, { name: 'B' });
    expect((await listProjectCards(db, { clientId: acme.id })).map((p) => p.name)).toEqual(['A']);
    expect((await listProjectCards(db, { typeId: web.id })).map((p) => p.name)).toEqual(['A']);
    const [card] = await listProjectCards(db, { leadId: lead.id });
    expect(card).toMatchObject({ name: 'A', clientName: 'Acme', typeName: 'Website', leadName: 'Lina' });
  });

  test('progress counts only tasks in done', async () => {
    const db = await createTestDb();
    const p = await makeProject(db);
    await makeTask(db, { projectId: p.id, status: 'done' });
    await makeTask(db, { projectId: p.id, status: 'review' });
    await makeTask(db, { projectId: p.id, status: 'todo' });
    await makeTask(db, { projectId: p.id, status: 'done' });
    const empty = await makeProject(db);
    const cards = await listProjectCards(db, {});
    expect(cards.find((c) => c.id === p.id)?.progress).toBe(50);
    expect(cards.find((c) => c.id === empty.id)?.progress).toBe(0);
  });

  test('isOverdue ignores completed projects', async () => {
    const db = await createTestDb();
    await makeProject(db, { name: 'Late', deadline: '2020-01-01' });
    await makeProject(db, { name: 'Done late', deadline: '2020-01-01', status: 'completed' });
    await makeProject(db, { name: 'Future', deadline: '2999-01-01' });
    const cards = await listProjectCards(db, {}, '2026-12-17');
    expect(Object.fromEntries(cards.map((c) => [c.name, c.isOverdue]))).toEqual({
      Late: true, 'Done late': false, Future: false,
    });
  });

  test('sorts by deadline ascending with no deadline last, then name', async () => {
    const db = await createTestDb();
    await makeProject(db, { name: 'Zed' });
    await makeProject(db, { name: 'Beta', deadline: '2027-05-01' });
    await makeProject(db, { name: 'Alpha', deadline: '2027-05-01' });
    await makeProject(db, { name: 'Soon', deadline: '2027-01-01' });
    expect((await listProjectCards(db, {})).map((p) => p.name)).toEqual(['Soon', 'Alpha', 'Beta', 'Zed']);
  });
});
