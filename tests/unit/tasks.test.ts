import { describe, expect, test } from 'vitest';
import { and, asc, eq } from 'drizzle-orm';
import { tasks, type TaskStatus } from '@/db/schema';
import type { Db } from '@/db';
import { createTask, deleteTask, listBoard, moveTask, updateTask } from '@/features/tasks/service';
import { ForbiddenError, ValidationError } from '@/lib/errors';
import { createTestDb, makeProject } from '../helpers/db';
import { makeActor } from '../helpers/actors';

async function column(db: Db, projectId: string, status: TaskStatus) {
  return db
    .select({ title: tasks.title, position: tasks.position })
    .from(tasks)
    .where(and(eq(tasks.projectId, projectId), eq(tasks.status, status)))
    .orderBy(asc(tasks.position));
}

describe('tasks service', () => {
  test('createTask defaults to todo/medium and appends', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const p = await makeProject(db);
    const a = await createTask(db, m, p.id, { title: ' Wireframes ' });
    const b = await createTask(db, m, p.id, { title: 'Copy' });
    expect(a).toMatchObject({ title: 'Wireframes', status: 'todo', priority: 'medium', position: 0 });
    expect(b.position).toBe(1);
    await expect(createTask(db, m, p.id, { title: '' })).rejects.toThrow(ValidationError);
    await expect(createTask(db, m, p.id, { title: 'x'.repeat(201) })).rejects.toThrow(ValidationError);
  });

  test('moveTask reorders within a column', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const p = await makeProject(db);
    const [a] = [await createTask(db, m, p.id, { title: 'A' }), await createTask(db, m, p.id, { title: 'B' }), await createTask(db, m, p.id, { title: 'C' })];
    await moveTask(db, m, a.id, 'todo', 2);
    expect(await column(db, p.id, 'todo')).toEqual([
      { title: 'B', position: 0 }, { title: 'C', position: 1 }, { title: 'A', position: 2 },
    ]);
  });

  test('moveTask moves across columns into an empty column', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const p = await makeProject(db);
    const a = await createTask(db, m, p.id, { title: 'A' });
    await createTask(db, m, p.id, { title: 'B' });
    await moveTask(db, m, a.id, 'done', 0);
    expect(await column(db, p.id, 'done')).toEqual([{ title: 'A', position: 0 }]);
    expect(await column(db, p.id, 'todo')).toEqual([{ title: 'B', position: 0 }]);
  });

  test('moveTask clamps an out-of-range index', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const p = await makeProject(db);
    const a = await createTask(db, m, p.id, { title: 'A', status: 'review' });
    await createTask(db, m, p.id, { title: 'B' });
    await moveTask(db, m, a.id, 'todo', 99);
    expect((await column(db, p.id, 'todo')).map((t) => t.title)).toEqual(['B', 'A']);
    await moveTask(db, m, a.id, 'todo', -5);
    expect((await column(db, p.id, 'todo')).map((t) => t.title)).toEqual(['A', 'B']);
  });

  test('positions stay contiguous after several moves', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const p = await makeProject(db);
    const ids = [];
    for (const t of ['A', 'B', 'C', 'D']) ids.push((await createTask(db, m, p.id, { title: t })).id);
    await moveTask(db, m, ids[1], 'in_progress', 0);
    await moveTask(db, m, ids[3], 'in_progress', 0);
    await moveTask(db, m, ids[0], 'in_progress', 1);
    await moveTask(db, m, ids[3], 'todo', 0);
    for (const s of ['todo', 'in_progress'] as const) {
      const col = await column(db, p.id, s);
      expect(col.map((t) => t.position)).toEqual(col.map((_, i) => i));
    }
    expect((await column(db, p.id, 'in_progress')).map((t) => t.title)).toEqual(['A', 'B']);
    expect((await column(db, p.id, 'todo')).map((t) => t.title)).toEqual(['D', 'C']);
  });

  test('updating status via updateTask appends to the new column', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const p = await makeProject(db);
    await createTask(db, m, p.id, { title: 'Existing', status: 'review' });
    const a = await createTask(db, m, p.id, { title: 'A' });
    const updated = await updateTask(db, m, a.id, { status: 'review', priority: 'urgent', dueDate: '2027-01-10' });
    expect(updated).toMatchObject({ status: 'review', position: 1, priority: 'urgent', dueDate: '2027-01-10' });
  });

  test('member cannot delete a task', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const admin = await makeActor(db, 'admin');
    const p = await makeProject(db);
    const a = await createTask(db, m, p.id, { title: 'A' });
    await expect(deleteTask(db, m, a.id)).rejects.toThrow(ForbiddenError);
    await deleteTask(db, admin, a.id);
    expect(await db.$count(tasks)).toBe(0);
  });

  test('listBoard returns all five columns even when empty', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const p = await makeProject(db);
    await createTask(db, m, p.id, { title: 'Late', dueDate: '2020-01-01', assigneeId: m.id });
    await createTask(db, m, p.id, { title: 'Done late', dueDate: '2020-01-01', status: 'done' });
    const board = await listBoard(db, p.id, '2026-12-17');
    expect(Object.keys(board)).toEqual(['backlog', 'todo', 'in_progress', 'review', 'done']);
    expect(board.backlog).toEqual([]);
    expect(board.todo[0]).toMatchObject({ title: 'Late', isOverdue: true, assignee: { id: m.id, name: m.name } });
    expect(board.done[0]).toMatchObject({ title: 'Done late', isOverdue: false, assignee: null });
  });
});
