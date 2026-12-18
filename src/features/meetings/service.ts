import { and, asc, desc, eq, inArray, type SQL } from 'drizzle-orm';
import type { JSONContent } from '@tiptap/react';
import { z } from 'zod';
import type { Db } from '@/db';
import {
  actionItems, clients, contacts, meetingAttendees, meetings, projects, tasks, users,
  type ActionItem, type Meeting,
} from '@/db/schema';
import { appendTask } from '@/features/tasks/service';
import { assertAdmin, type Actor } from '@/lib/auth/actor';
import { NotFoundError, ValidationError } from '@/lib/errors';
import { optionalDate, optionalId, parse, isUuid } from '@/lib/validate';

/** Tiptap JSON document. Stored as-is in jsonb. */
export type RichText = JSONContent | null;

export type MeetingInput = {
  title: string;
  startsAt: string;
  projectId?: string | null;
  clientId?: string | null;
  agenda?: RichText;
  notes?: RichText;
  attendeeUserIds: string[];
  attendeeContactIds: string[];
};

const richText = z
  .object({ type: z.literal('doc'), content: z.array(z.unknown()).optional() })
  .passthrough()
  .nullable()
  .optional()
  .transform((v) => (v ?? null) as RichText);

const meetingSchema = z.object({
  title: z.string().trim().min(1, 'Meeting title is required.').max(160, 'Meeting title is too long.'),
  startsAt: z
    .string()
    .min(1, 'Choose a date and time.')
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Choose a valid date and time.')
    .transform((v) => new Date(v)),
  projectId: optionalId,
  clientId: optionalId,
  agenda: richText,
  notes: richText,
  attendeeUserIds: z.array(z.string().uuid()).default([]),
  attendeeContactIds: z.array(z.string().uuid()).default([]),
});

/** Validates links between project, client and contact attendees; fills client from the project. */
async function resolveLinks(db: Db, data: z.infer<typeof meetingSchema>) {
  let clientId = data.clientId;
  if (data.projectId) {
    const [project] = await db
      .select({ clientId: projects.clientId })
      .from(projects)
      .where(eq(projects.id, data.projectId));
    if (!project) throw new ValidationError('Project not found.');
    if (clientId && clientId !== project.clientId) {
      throw new ValidationError('That project belongs to a different client.');
    }
    clientId = project.clientId;
  }
  const contactIds = [...new Set(data.attendeeContactIds)];
  if (contactIds.length) {
    if (!clientId) throw new ValidationError('Pick a client before adding client contacts.');
    const rows = await db
      .select({ id: contacts.id })
      .from(contacts)
      .where(and(inArray(contacts.id, contactIds), eq(contacts.clientId, clientId)));
    if (rows.length !== contactIds.length) {
      throw new ValidationError("Client contacts must belong to this meeting's client.");
    }
  }
  return { clientId, contactIds, userIds: [...new Set(data.attendeeUserIds)] };
}

async function writeAttendees(
  tx: Parameters<Parameters<Db['transaction']>[0]>[0],
  meetingId: string,
  userIds: string[],
  contactIds: string[],
) {
  await tx.delete(meetingAttendees).where(eq(meetingAttendees.meetingId, meetingId));
  const rows = [
    ...userIds.map((userId) => ({ meetingId, userId })),
    ...contactIds.map((contactId) => ({ meetingId, contactId })),
  ];
  if (rows.length) await tx.insert(meetingAttendees).values(rows);
}

export async function createMeeting(db: Db, _actor: Actor, input: MeetingInput): Promise<Meeting> {
  const data = parse(meetingSchema, input);
  const { clientId, contactIds, userIds } = await resolveLinks(db, data);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(meetings)
      .values({
        title: data.title, startsAt: data.startsAt, projectId: data.projectId, clientId,
        agenda: data.agenda, notes: data.notes,
      })
      .returning();
    await writeAttendees(tx, row.id, userIds, contactIds);
    return row;
  });
}

export async function updateMeeting(db: Db, _actor: Actor, id: string, input: MeetingInput): Promise<Meeting> {
  const data = parse(meetingSchema, input);
  const { clientId, contactIds, userIds } = await resolveLinks(db, data);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(meetings)
      .set({
        title: data.title, startsAt: data.startsAt, projectId: data.projectId, clientId,
        agenda: data.agenda, notes: data.notes,
      })
      .where(eq(meetings.id, id))
      .returning();
    if (!row) throw new NotFoundError('Meeting not found.');
    await writeAttendees(tx, id, userIds, contactIds);
    return row;
  });
}

/** Admin only. Action items go with the meeting; tasks already created from them stay. */
export async function deleteMeeting(db: Db, actor: Actor, id: string): Promise<void> {
  assertAdmin(actor);
  await db.delete(meetings).where(eq(meetings.id, id));
}

const actionItemSchema = z.object({
  text: z.string().trim().min(1, 'Action item text is required.').max(200, 'Action item is too long (max 200).'),
  assigneeId: optionalId,
  dueDate: optionalDate,
});

export type ActionItemInput = { text: string; assigneeId?: string | null; dueDate?: string | null };

export async function addActionItem(db: Db, _actor: Actor, meetingId: string, input: ActionItemInput): Promise<ActionItem> {
  const data = parse(actionItemSchema, input);
  const [meeting] = await db.select({ id: meetings.id }).from(meetings).where(eq(meetings.id, meetingId));
  if (!meeting) throw new NotFoundError('Meeting not found.');
  const [row] = await db.insert(actionItems).values({ ...data, meetingId }).returning();
  return row;
}

export async function updateActionItem(db: Db, _actor: Actor, id: string, patch: Partial<ActionItemInput>): Promise<ActionItem> {
  const data = parse(actionItemSchema.partial(), patch);
  const [row] = await db.update(actionItems).set(data).where(eq(actionItems.id, id)).returning();
  if (!row) throw new NotFoundError('Action item not found.');
  return row;
}

export async function deleteActionItem(db: Db, actor: Actor, id: string): Promise<void> {
  assertAdmin(actor);
  await db.delete(actionItems).where(eq(actionItems.id, id));
}

/** Turns an action item into a To do task on the meeting's project. Safe to call twice. */
export async function convertActionItemToTask(
  db: Db,
  _actor: Actor,
  actionItemId: string,
): Promise<{ taskId: string; created: boolean }> {
  return db.transaction(async (tx) => {
    const [item] = await tx.select().from(actionItems).where(eq(actionItems.id, actionItemId)).for('update');
    if (!item) throw new NotFoundError('Action item not found.');
    if (item.taskId) return { taskId: item.taskId, created: false };
    const [meeting] = await tx.select().from(meetings).where(eq(meetings.id, item.meetingId));
    if (!meeting?.projectId) throw new ValidationError('Link this meeting to a project first.');
    const task = await appendTask(tx, {
      projectId: meeting.projectId,
      title: item.text,
      status: 'todo',
      assigneeId: item.assigneeId,
      dueDate: item.dueDate,
      description: `From meeting: ${meeting.title} (${meeting.startsAt.toISOString().slice(0, 10)})`,
    });
    await tx.update(actionItems).set({ taskId: task.id }).where(eq(actionItems.id, item.id));
    return { taskId: task.id, created: true };
  });
}

/** The meeting a task was created from, if any. */
export async function getTaskSourceMeeting(db: Db, taskId: string): Promise<{ id: string; title: string } | null> {
  const [row] = await db
    .select({ id: meetings.id, title: meetings.title })
    .from(actionItems)
    .innerJoin(meetings, eq(meetings.id, actionItems.meetingId))
    .where(eq(actionItems.taskId, taskId));
  return row ?? null;
}

/** Source meetings for many tasks at once (for the board). */
export async function getTaskSourceMeetings(db: Db, projectId: string): Promise<Record<string, { id: string; title: string }>> {
  const rows = await db
    .select({ taskId: actionItems.taskId, id: meetings.id, title: meetings.title })
    .from(actionItems)
    .innerJoin(meetings, eq(meetings.id, actionItems.meetingId))
    .innerJoin(tasks, eq(tasks.id, actionItems.taskId))
    .where(eq(tasks.projectId, projectId));
  return Object.fromEntries(rows.map((r) => [r.taskId!, { id: r.id, title: r.title }]));
}

export type MeetingListRow = {
  id: string;
  title: string;
  startsAt: Date;
  project: { id: string; name: string } | null;
  client: { id: string; name: string } | null;
};

export async function listMeetings(db: Db, filters: { projectId?: string; clientId?: string }): Promise<MeetingListRow[]> {
  const where: SQL[] = [];
  if (filters.projectId) where.push(eq(meetings.projectId, filters.projectId));
  if (filters.clientId) where.push(eq(meetings.clientId, filters.clientId));
  const rows = await db
    .select({
      id: meetings.id,
      title: meetings.title,
      startsAt: meetings.startsAt,
      projectId: projects.id,
      projectName: projects.name,
      clientId: clients.id,
      clientName: clients.name,
    })
    .from(meetings)
    .leftJoin(projects, eq(projects.id, meetings.projectId))
    .leftJoin(clients, eq(clients.id, meetings.clientId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(meetings.startsAt));
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    startsAt: r.startsAt,
    project: r.projectId ? { id: r.projectId, name: r.projectName! } : null,
    client: r.clientId ? { id: r.clientId, name: r.clientName! } : null,
  }));
}

export async function getMeeting(db: Db, id: string) {
  if (!isUuid(id)) throw new NotFoundError('Meeting not found.');
  const [meeting] = await db.select().from(meetings).where(eq(meetings.id, id));
  if (!meeting) throw new NotFoundError('Meeting not found.');
  const [attUsers, attContacts, items, project, client] = await Promise.all([
    db
      .select({ id: users.id, name: users.name })
      .from(meetingAttendees)
      .innerJoin(users, eq(users.id, meetingAttendees.userId))
      .where(eq(meetingAttendees.meetingId, id))
      .orderBy(asc(users.name)),
    db
      .select({ id: contacts.id, name: contacts.name, role: contacts.role })
      .from(meetingAttendees)
      .innerJoin(contacts, eq(contacts.id, meetingAttendees.contactId))
      .where(eq(meetingAttendees.meetingId, id))
      .orderBy(asc(contacts.name)),
    db
      .select({
        id: actionItems.id,
        text: actionItems.text,
        dueDate: actionItems.dueDate,
        assigneeId: actionItems.assigneeId,
        assigneeName: users.name,
        taskId: actionItems.taskId,
        taskStatus: tasks.status,
      })
      .from(actionItems)
      .leftJoin(users, eq(users.id, actionItems.assigneeId))
      .leftJoin(tasks, eq(tasks.id, actionItems.taskId))
      .where(eq(actionItems.meetingId, id))
      .orderBy(asc(actionItems.createdAt)),
    meeting.projectId
      ? db.select({ id: projects.id, name: projects.name }).from(projects).where(eq(projects.id, meeting.projectId)).then((r) => r[0] ?? null)
      : null,
    meeting.clientId
      ? db.select({ id: clients.id, name: clients.name }).from(clients).where(eq(clients.id, meeting.clientId)).then((r) => r[0] ?? null)
      : null,
  ]);
  return {
    ...meeting,
    agenda: meeting.agenda as RichText,
    notes: meeting.notes as RichText,
    project,
    client,
    attendees: { users: attUsers, contacts: attContacts },
    actionItems: items,
  };
}
