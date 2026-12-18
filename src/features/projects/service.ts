import { alias } from 'drizzle-orm/pg-core';
import { asc, count, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '@/db';
import {
  clients, projectLinks, projectStatus, projects, projectTypes, users,
  type Project, type ProjectStatus,
} from '@/db/schema';
import { assertAdmin, type Actor } from '@/lib/auth/actor';
import { ConflictError, NotFoundError, ValidationError } from '@/lib/errors';
import { optionalDate, optionalId, parse, isUuid } from '@/lib/validate';

export type ProjectInput = {
  name: string;
  clientId: string;
  leadId?: string | null;
  typeId?: string | null;
  startDate?: string | null;
  deadline?: string | null;
  status?: ProjectStatus;
};

const projectFields = {
  name: z.string().trim().min(1, 'Project name is required.').max(160, 'Project name is too long.'),
  clientId: z.string().uuid('Choose a client.'),
  leadId: optionalId,
  typeId: optionalId,
  startDate: optionalDate,
  deadline: optionalDate,
  status: z.enum(projectStatus.enumValues),
};
const createSchema = z.object({ ...projectFields, status: projectFields.status.default('active') });
const updateSchema = z.object(projectFields).partial();

function checkDates(startDate: string | null | undefined, deadline: string | null | undefined) {
  if (startDate && deadline && deadline < startDate) {
    throw new ValidationError("Deadline can't be before the start date.");
  }
}

async function assertClientExists(db: Db, clientId: string) {
  const [row] = await db.select({ id: clients.id }).from(clients).where(eq(clients.id, clientId));
  if (!row) throw new ValidationError('Choose a client.');
}

export async function createProject(db: Db, _actor: Actor, input: ProjectInput): Promise<Project> {
  const data = parse(createSchema, input);
  checkDates(data.startDate, data.deadline);
  await assertClientExists(db, data.clientId);
  const [row] = await db.insert(projects).values(data).returning();
  return row;
}

export async function updateProject(
  db: Db,
  _actor: Actor,
  id: string,
  patch: Partial<ProjectInput>,
): Promise<Project> {
  const data = parse(updateSchema, patch);
  const [current] = await db.select().from(projects).where(eq(projects.id, id));
  if (!current) throw new NotFoundError('Project not found.');
  checkDates(
    data.startDate !== undefined ? data.startDate : current.startDate,
    data.deadline !== undefined ? data.deadline : current.deadline,
  );
  if (data.clientId) await assertClientExists(db, data.clientId);
  const [row] = await db.update(projects).set(data).where(eq(projects.id, id)).returning();
  return row;
}

/** Admin only. Tasks and links are deleted with the project; meetings and docs are kept but unlinked. */
export async function deleteProject(db: Db, actor: Actor, id: string): Promise<void> {
  assertAdmin(actor);
  const deleted = await db.delete(projects).where(eq(projects.id, id)).returning({ id: projects.id });
  if (deleted.length === 0) throw new NotFoundError('Project not found.');
}

const linksSchema = z.array(
  z.object({
    label: z.string().trim().min(1, 'Each link needs a label.').max(60, 'Link label is too long.'),
    url: z
      .string()
      .trim()
      .url('Enter a full link, starting with https://')
      .refine((u) => /^https?:$/.test(new URL(u).protocol), 'Links must start with http:// or https://'),
  }),
);

export async function setProjectLinks(
  db: Db,
  _actor: Actor,
  projectId: string,
  links: { label: string; url: string }[],
): Promise<void> {
  const data = parse(linksSchema, links);
  await db.transaction(async (tx) => {
    await tx.delete(projectLinks).where(eq(projectLinks.projectId, projectId));
    if (data.length) await tx.insert(projectLinks).values(data.map((l) => ({ ...l, projectId })));
  });
}

const lead = alias(users, 'lead');

export async function getProject(db: Db, id: string) {
  if (!isUuid(id)) throw new NotFoundError('Project not found.');
  const [row] = await db
    .select({
      project: projects,
      client: { id: clients.id, name: clients.name },
      type: { id: projectTypes.id, name: projectTypes.name },
      lead: { id: lead.id, name: lead.name },
    })
    .from(projects)
    .innerJoin(clients, eq(clients.id, projects.clientId))
    .leftJoin(projectTypes, eq(projectTypes.id, projects.typeId))
    .leftJoin(lead, eq(lead.id, projects.leadId))
    .where(eq(projects.id, id));
  if (!row) throw new NotFoundError('Project not found.');
  const links = await db
    .select({ id: projectLinks.id, label: projectLinks.label, url: projectLinks.url })
    .from(projectLinks)
    .where(eq(projectLinks.projectId, id))
    .orderBy(asc(projectLinks.createdAt), asc(projectLinks.label));
  return {
    ...row.project,
    client: row.client,
    type: row.type?.id ? row.type : null,
    lead: row.lead?.id ? row.lead : null,
    links,
  };
}

export async function listProjectOptions(db: Db) {
  return db
    .select({ id: projects.id, name: projects.name, clientId: projects.clientId, clientName: clients.name })
    .from(projects)
    .innerJoin(clients, eq(clients.id, projects.clientId))
    .orderBy(asc(sql`lower(${projects.name})`));
}

export async function listProjectTypes(db: Db) {
  return db.select({ id: projectTypes.id, name: projectTypes.name }).from(projectTypes).orderBy(asc(projectTypes.name));
}

export async function createProjectType(db: Db, actor: Actor, name: string) {
  assertAdmin(actor);
  const clean = parse(z.string().trim().min(1, 'Type name is required.').max(40, 'Type name is too long.'), name);
  const [dup] = await db
    .select({ id: projectTypes.id })
    .from(projectTypes)
    .where(sql`lower(${projectTypes.name}) = lower(${clean})`);
  if (dup) throw new ConflictError('That project type already exists.');
  const [row] = await db.insert(projectTypes).values({ name: clean }).returning();
  return row;
}

export async function deleteProjectType(db: Db, actor: Actor, id: string): Promise<void> {
  assertAdmin(actor);
  const [{ n }] = await db.select({ n: count() }).from(projects).where(eq(projects.typeId, id));
  if (n > 0) throw new ConflictError(`This type is used by ${n} project${n === 1 ? '' : 's'}. Change them first.`);
  await db.delete(projectTypes).where(eq(projectTypes.id, id));
}
