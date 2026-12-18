import { and, asc, eq, max, ne } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '@/db';
import {
  priority as priorityEnum, projects, taskStatus, tasks, users, TASK_STATUSES,
  type Priority, type Task, type TaskStatus,
} from '@/db/schema';
import { assertAdmin, type Actor } from '@/lib/auth/actor';
import { NotFoundError, ValidationError } from '@/lib/errors';
import { todayISO } from '@/lib/labels';
import { optionalDate, optionalId, parse } from '@/lib/validate';

export type TaskInput = {
  title: string;
  description?: string | null;
  assigneeId?: string | null;
  dueDate?: string | null;
  priority?: Priority;
  status?: TaskStatus;
};

const fields = {
  title: z.string().trim().min(1, 'Task title is required.').max(200, 'Task title is too long (max 200).'),
  description: z
    .string()
    .max(10_000, 'Description is too long.')
    .optional()
    .nullable()
    .transform((v) => (v && v.trim() ? v : null)),
  assigneeId: optionalId,
  dueDate: optionalDate,
  priority: z.enum(priorityEnum.enumValues),
  status: z.enum(taskStatus.enumValues),
};
const createSchema = z.object({
  ...fields,
  priority: fields.priority.default('medium'),
  status: fields.status.default('todo'),
});
const updateSchema = z.object(fields).partial();

export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

async function nextPosition(tx: Db | Tx, projectId: string, status: TaskStatus): Promise<number> {
  const [{ m }] = await tx
    .select({ m: max(tasks.position) })
    .from(tasks)
    .where(and(eq(tasks.projectId, projectId), eq(tasks.status, status)));
  return (m ?? -1) + 1;
}

/** Rewrites positions of one column to 0..n-1 in the given order. */
async function writeOrder(tx: Tx, ids: string[], status: TaskStatus) {
  for (const [i, id] of ids.entries()) {
    await tx.update(tasks).set({ status, position: i }).where(eq(tasks.id, id));
  }
}

async function columnIds(tx: Tx, projectId: string, status: TaskStatus, excludeId: string) {
  const rows = await tx
    .select({ id: tasks.id })
    .from(tasks)
    .where(and(eq(tasks.projectId, projectId), eq(tasks.status, status), ne(tasks.id, excludeId)))
    .orderBy(asc(tasks.position), asc(tasks.createdAt));
  return rows.map((r) => r.id);
}

/** Inserts a task at the bottom of its column, inside an existing transaction. */
export async function appendTask(
  tx: Tx,
  values: Omit<typeof tasks.$inferInsert, 'position'> & { status: TaskStatus },
): Promise<Task> {
  const position = await nextPosition(tx, values.projectId, values.status);
  const [row] = await tx.insert(tasks).values({ ...values, position }).returning();
  return row;
}

export async function createTask(db: Db, _actor: Actor, projectId: string, input: TaskInput): Promise<Task> {
  const data = parse(createSchema, input);
  const [project] = await db.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId));
  if (!project) throw new ValidationError('Project not found.');
  return db.transaction((tx) => appendTask(tx, { ...data, projectId }));
}

/** Edits a task. Changing its status moves it to the bottom of the new column. */
export async function updateTask(db: Db, _actor: Actor, id: string, patch: Partial<TaskInput>): Promise<Task> {
  const data = parse(updateSchema, patch);
  return db.transaction(async (tx) => {
    const [current] = await tx.select().from(tasks).where(eq(tasks.id, id));
    if (!current) throw new NotFoundError('Task not found.');
    const statusChanged = data.status && data.status !== current.status;
    const position = statusChanged ? await nextPosition(tx, current.projectId, data.status!) : current.position;
    const [row] = await tx.update(tasks).set({ ...data, position }).where(eq(tasks.id, id)).returning();
    if (statusChanged) {
      await writeOrder(tx, await columnIds(tx, current.projectId, current.status, id), current.status);
    }
    return row;
  });
}

export async function deleteTask(db: Db, actor: Actor, id: string): Promise<void> {
  assertAdmin(actor);
  await db.transaction(async (tx) => {
    const [row] = await tx.delete(tasks).where(eq(tasks.id, id)).returning();
    if (!row) throw new NotFoundError('Task not found.');
    await writeOrder(tx, await columnIds(tx, row.projectId, row.status, id), row.status);
  });
}

/** Drag and drop: puts the task at `toIndex` (clamped) in `toStatus` and renumbers both affected columns. */
export async function moveTask(
  db: Db,
  _actor: Actor,
  taskId: string,
  toStatus: TaskStatus,
  toIndex: number,
): Promise<void> {
  parse(z.enum(taskStatus.enumValues), toStatus);
  await db.transaction(async (tx) => {
    const [task] = await tx.select().from(tasks).where(eq(tasks.id, taskId));
    if (!task) throw new NotFoundError('Task not found.');
    const dest = await columnIds(tx, task.projectId, toStatus, taskId);
    const index = Math.max(0, Math.min(Math.trunc(toIndex) || 0, dest.length));
    dest.splice(index, 0, taskId);
    await writeOrder(tx, dest, toStatus);
    if (task.status !== toStatus) {
      await writeOrder(tx, await columnIds(tx, task.projectId, task.status, taskId), task.status);
    }
  });
}

export type TaskCardData = {
  id: string;
  title: string;
  description: string | null;
  priority: Priority;
  status: TaskStatus;
  dueDate: string | null;
  assignee: { id: string; name: string } | null;
  isOverdue: boolean;
};

export type Board = Record<TaskStatus, TaskCardData[]>;

export async function listBoard(db: Db, projectId: string, today: string = todayISO()): Promise<Board> {
  const rows = await db
    .select({
      id: tasks.id,
      title: tasks.title,
      description: tasks.description,
      priority: tasks.priority,
      status: tasks.status,
      dueDate: tasks.dueDate,
      assigneeId: users.id,
      assigneeName: users.name,
    })
    .from(tasks)
    .leftJoin(users, eq(users.id, tasks.assigneeId))
    .where(eq(tasks.projectId, projectId))
    .orderBy(asc(tasks.position), asc(tasks.createdAt));

  const board = Object.fromEntries(TASK_STATUSES.map((s) => [s, [] as TaskCardData[]])) as Board;
  for (const { assigneeId, assigneeName, ...r } of rows) {
    board[r.status].push({
      ...r,
      assignee: assigneeId ? { id: assigneeId, name: assigneeName! } : null,
      isOverdue: !!r.dueDate && r.dueDate < today && r.status !== 'done',
    });
  }
  return board;
}
