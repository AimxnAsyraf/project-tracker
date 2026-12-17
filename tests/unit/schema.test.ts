import { describe, expect, test } from 'vitest';
import { TASK_STATUSES, priority, projectStatus, role, docs, meetings, meetingAttendees } from '@/db/schema';
import { createTestDb, makeClient, makeProject } from '../helpers/db';

describe('schema', () => {
  test('migrations apply and enums match the spec', async () => {
    const db = await createTestDb();
    expect(TASK_STATUSES).toEqual(['backlog', 'todo', 'in_progress', 'review', 'done']);
    expect(projectStatus.enumValues).toEqual(['active', 'on_hold', 'completed', 'archived']);
    expect(priority.enumValues).toEqual(['low', 'medium', 'high', 'urgent']);
    expect(role.enumValues).toEqual(['admin', 'member']);
    const client = await makeClient(db);
    const project = await makeProject(db, { clientId: client.id });
    expect(project.status).toBe('active');
  });

  test('a doc cannot belong to both a project and a client', async () => {
    const db = await createTestDb();
    const client = await makeClient(db);
    const project = await makeProject(db, { clientId: client.id });
    await expect(
      db.insert(docs).values({ title: 'x', projectId: project.id, clientId: client.id }),
    ).rejects.toThrow();
  });

  test('an attendee row must reference exactly one of user or contact', async () => {
    const db = await createTestDb();
    const [m] = await db.insert(meetings).values({ title: 'Kickoff', startsAt: new Date() }).returning();
    await expect(db.insert(meetingAttendees).values({ meetingId: m.id })).rejects.toThrow();
    expect(await db.$count(meetingAttendees)).toBe(0);
  });
});
