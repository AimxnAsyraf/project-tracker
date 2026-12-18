import { describe, expect, test } from 'vitest';
import { eq } from 'drizzle-orm';
import { actionItems, tasks } from '@/db/schema';
import {
  addActionItem, convertActionItemToTask, createMeeting, deleteActionItem, deleteMeeting, getMeeting,
  getTaskSourceMeeting, listMeetings, updateMeeting,
} from '@/features/meetings/service';
import { addContact } from '@/features/clients/service';
import { ForbiddenError, ValidationError } from '@/lib/errors';
import { createTestDb, makeClient, makeProject, makeTask } from '../helpers/db';
import { makeActor } from '../helpers/actors';

const base = { title: 'Kickoff', startsAt: '2027-01-05T02:00:00.000Z', attendeeUserIds: [], attendeeContactIds: [] };

describe('meetings service', () => {
  test('createMeeting infers client from project', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const c = await makeClient(db);
    const p = await makeProject(db, { clientId: c.id });
    const mt = await createMeeting(db, m, { ...base, projectId: p.id, attendeeUserIds: [m.id] });
    expect(mt).toMatchObject({ projectId: p.id, clientId: c.id });
    const full = await getMeeting(db, mt.id);
    expect(full.attendees.users.map((u) => u.id)).toEqual([m.id]);
  });

  test('mismatched project and client is rejected', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const other = await makeClient(db);
    const p = await makeProject(db);
    await expect(createMeeting(db, m, { ...base, projectId: p.id, clientId: other.id })).rejects.toThrow(
      'That project belongs to a different client.',
    );
  });

  test('contact attendee from another client is rejected', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const c = await makeClient(db);
    const other = await makeClient(db);
    const ok = await addContact(db, m, c.id, { name: 'Sara' });
    const stranger = await addContact(db, m, other.id, { name: 'Bob' });
    await expect(createMeeting(db, m, { ...base, clientId: c.id, attendeeContactIds: [stranger.id] })).rejects.toThrow(ValidationError);
    await expect(createMeeting(db, m, { ...base, attendeeContactIds: [ok.id] })).rejects.toThrow(ValidationError);
    const mt = await createMeeting(db, m, { ...base, clientId: c.id, attendeeContactIds: [ok.id] });
    expect((await getMeeting(db, mt.id)).attendees.contacts.map((x) => x.name)).toEqual(['Sara']);
  });

  test('updateMeeting replaces the attendee set', async () => {
    const db = await createTestDb();
    const a = await makeActor(db);
    const b = await makeActor(db);
    const mt = await createMeeting(db, a, { ...base, attendeeUserIds: [a.id] });
    await updateMeeting(db, a, mt.id, { ...base, title: 'Kickoff v2', attendeeUserIds: [b.id] });
    const full = await getMeeting(db, mt.id);
    expect(full.title).toBe('Kickoff v2');
    expect(full.attendees.users.map((u) => u.id)).toEqual([b.id]);
  });

  test('convertActionItemToTask creates a todo task on the project board', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const p = await makeProject(db);
    await makeTask(db, { projectId: p.id, status: 'todo' });
    const mt = await createMeeting(db, m, { ...base, projectId: p.id });
    const ai = await addActionItem(db, m, mt.id, { text: 'Send sitemap', assigneeId: m.id, dueDate: '2027-01-09' });
    const res = await convertActionItemToTask(db, m, ai.id);
    expect(res.created).toBe(true);
    const [task] = await db.select().from(tasks).where(eq(tasks.id, res.taskId));
    expect(task).toMatchObject({
      projectId: p.id, title: 'Send sitemap', status: 'todo', position: 1, assigneeId: m.id, dueDate: '2027-01-09',
      description: 'From meeting: Kickoff (2027-01-05)',
    });
  });

  test('convertActionItemToTask is idempotent', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const p = await makeProject(db);
    const mt = await createMeeting(db, m, { ...base, projectId: p.id });
    const ai = await addActionItem(db, m, mt.id, { text: 'Send sitemap' });
    const first = await convertActionItemToTask(db, m, ai.id);
    const second = await convertActionItemToTask(db, m, ai.id);
    expect(second).toEqual({ taskId: first.taskId, created: false });
    expect(await db.$count(tasks)).toBe(1);
  });

  test('convertActionItemToTask requires the meeting to have a project', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const mt = await createMeeting(db, m, base);
    const ai = await addActionItem(db, m, mt.id, { text: 'Follow up' });
    await expect(convertActionItemToTask(db, m, ai.id)).rejects.toThrow('Link this meeting to a project first.');
    expect(await db.$count(tasks)).toBe(0);
  });

  test('getTaskSourceMeeting returns the meeting for a converted task and null otherwise', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const p = await makeProject(db);
    const mt = await createMeeting(db, m, { ...base, projectId: p.id });
    const ai = await addActionItem(db, m, mt.id, { text: 'Send sitemap' });
    const { taskId } = await convertActionItemToTask(db, m, ai.id);
    expect(await getTaskSourceMeeting(db, taskId)).toEqual({ id: mt.id, title: 'Kickoff' });
    const plain = await makeTask(db, { projectId: p.id });
    expect(await getTaskSourceMeeting(db, plain.id)).toBeNull();
  });

  test('member cannot delete a meeting or action item', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const mt = await createMeeting(db, m, base);
    const ai = await addActionItem(db, m, mt.id, { text: 'x' });
    await expect(deleteMeeting(db, m, mt.id)).rejects.toThrow(ForbiddenError);
    await expect(deleteActionItem(db, m, ai.id)).rejects.toThrow(ForbiddenError);
  });

  test('deleting a meeting keeps converted tasks', async () => {
    const db = await createTestDb();
    const admin = await makeActor(db, 'admin');
    const p = await makeProject(db);
    const mt = await createMeeting(db, admin, { ...base, projectId: p.id });
    const ai = await addActionItem(db, admin, mt.id, { text: 'Send sitemap' });
    await convertActionItemToTask(db, admin, ai.id);
    await deleteMeeting(db, admin, mt.id);
    expect(await db.$count(tasks)).toBe(1);
    expect(await db.$count(actionItems)).toBe(0);
  });

  test('listMeetings filters by project and returns newest first', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const p = await makeProject(db);
    await createMeeting(db, m, { ...base, title: 'Old', startsAt: '2026-01-01T00:00:00Z', projectId: p.id });
    await createMeeting(db, m, { ...base, title: 'New', startsAt: '2027-01-01T00:00:00Z', projectId: p.id });
    await createMeeting(db, m, { ...base, title: 'Other' });
    expect((await listMeetings(db, { projectId: p.id })).map((x) => x.title)).toEqual(['New', 'Old']);
    expect((await listMeetings(db, {})).length).toBe(3);
  });
});
