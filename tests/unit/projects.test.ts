import { describe, expect, test } from 'vitest';
import { eq } from 'drizzle-orm';
import { meetings, projectLinks, tasks } from '@/db/schema';
import {
  createProject, createProjectType, deleteProject, deleteProjectType, getProject, listProjectTypes,
  setProjectLinks, updateProject,
} from '@/features/projects/service';
import { ConflictError, ForbiddenError, ValidationError } from '@/lib/errors';
import { createTestDb, makeClient, makeTask } from '../helpers/db';
import { makeActor } from '../helpers/actors';

describe('projects service', () => {
  test('createProject defaults status to active', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const c = await makeClient(db);
    const p = await createProject(db, m, { name: ' Acme Website ', clientId: c.id });
    expect(p).toMatchObject({ name: 'Acme Website', status: 'active', clientId: c.id, leadId: null });
  });

  test('createProject requires an existing client', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    await expect(createProject(db, m, { name: 'X', clientId: '' })).rejects.toThrow(ValidationError);
    await expect(
      createProject(db, m, { name: 'X', clientId: '00000000-0000-4000-8000-000000000000' }),
    ).rejects.toThrow(ValidationError);
  });

  test('deadline before start date is rejected', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const c = await makeClient(db);
    await expect(
      createProject(db, m, { name: 'X', clientId: c.id, startDate: '2027-02-01', deadline: '2027-01-01' }),
    ).rejects.toThrow("Deadline can't be before the start date.");
    const p = await createProject(db, m, { name: 'X', clientId: c.id, startDate: '2027-01-01' });
    await expect(updateProject(db, m, p.id, { deadline: '2026-12-01' })).rejects.toThrow(ValidationError);
  });

  test('setProjectLinks rejects javascript: URLs and replaces the set', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const c = await makeClient(db);
    const p = await createProject(db, m, { name: 'X', clientId: c.id });
    await setProjectLinks(db, m, p.id, [{ label: 'Figma', url: 'https://figma.com/file/1' }, { label: 'Staging', url: 'http://staging.acme.test' }]);
    await expect(setProjectLinks(db, m, p.id, [{ label: 'Bad', url: 'javascript:alert(1)' }])).rejects.toThrow(ValidationError);
    await expect(setProjectLinks(db, m, p.id, [{ label: '', url: 'https://x.com' }])).rejects.toThrow(ValidationError);
    await setProjectLinks(db, m, p.id, [{ label: 'Drive', url: 'https://drive.google.com/x' }]);
    const full = await getProject(db, p.id);
    expect(full.links.map((l) => l.label)).toEqual(['Drive']);
  });

  test('member cannot delete a project or project type', async () => {
    const db = await createTestDb();
    const m = await makeActor(db);
    const admin = await makeActor(db, 'admin');
    const c = await makeClient(db);
    const p = await createProject(db, m, { name: 'X', clientId: c.id });
    const t = await createProjectType(db, admin, 'Video');
    await expect(deleteProject(db, m, p.id)).rejects.toThrow(ForbiddenError);
    await expect(deleteProjectType(db, m, t.id)).rejects.toThrow(ForbiddenError);
    await expect(createProjectType(db, m, 'Podcast')).rejects.toThrow(ForbiddenError);
  });

  test('deleteProjectType refuses when in use', async () => {
    const db = await createTestDb();
    const admin = await makeActor(db, 'admin');
    const c = await makeClient(db);
    const t = await createProjectType(db, admin, 'Website');
    await expect(createProjectType(db, admin, 'website')).rejects.toThrow(ConflictError);
    await createProject(db, admin, { name: 'X', clientId: c.id, typeId: t.id });
    await expect(deleteProjectType(db, admin, t.id)).rejects.toThrow(ConflictError);
    expect((await listProjectTypes(db)).map((x) => x.name)).toEqual(['Website']);
  });

  test('deleteProject removes its tasks and unlinks its meetings', async () => {
    const db = await createTestDb();
    const admin = await makeActor(db, 'admin');
    const c = await makeClient(db);
    const p = await createProject(db, admin, { name: 'X', clientId: c.id });
    await makeTask(db, { projectId: p.id });
    await setProjectLinks(db, admin, p.id, [{ label: 'Figma', url: 'https://figma.com' }]);
    const [mt] = await db.insert(meetings).values({ title: 'Kickoff', startsAt: new Date(), projectId: p.id }).returning();
    await deleteProject(db, admin, p.id);
    expect(await db.$count(tasks)).toBe(0);
    expect(await db.$count(projectLinks)).toBe(0);
    const [after] = await db.select().from(meetings).where(eq(meetings.id, mt.id));
    expect(after.projectId).toBeNull();
  });
});
