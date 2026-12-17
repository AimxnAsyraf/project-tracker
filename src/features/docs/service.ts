import { and, desc, eq, ilike, isNull, type SQL } from 'drizzle-orm';
import type { JSONContent } from '@tiptap/react';
import { z } from 'zod';
import type { Db } from '@/db';
import { clients, docs, projects, users, type Doc } from '@/db/schema';
import { assertAdmin, type Actor } from '@/lib/auth/actor';
import { NotFoundError, ValidationError } from '@/lib/errors';
import { optionalId, parse, isUuid } from '@/lib/validate';

export type DocInput = {
  title: string;
  projectId?: string | null;
  clientId?: string | null;
  content?: JSONContent | null;
};

const BOTH_OWNERS = 'A doc belongs to a project, a client, or neither — not both.';

const fields = {
  title: z.string().trim().min(1, 'Doc title is required.').max(200, 'Doc title is too long.'),
  projectId: optionalId,
  clientId: optionalId,
  content: z
    .object({ type: z.literal('doc') })
    .passthrough()
    .nullable()
    .optional()
    .transform((v) => (v ?? null) as JSONContent | null),
};

export async function createDoc(db: Db, actor: Actor, input: DocInput): Promise<Doc> {
  const data = parse(z.object(fields), input);
  if (data.projectId && data.clientId) throw new ValidationError(BOTH_OWNERS);
  const [row] = await db.insert(docs).values({ ...data, createdBy: actor.id }).returning();
  return row;
}

export async function updateDoc(db: Db, _actor: Actor, id: string, patch: Partial<DocInput>): Promise<Doc> {
  const data = parse(z.object(fields).partial(), patch);
  const [current] = await db.select().from(docs).where(eq(docs.id, id));
  if (!current) throw new NotFoundError('Doc not found.');
  const projectId = data.projectId !== undefined ? data.projectId : current.projectId;
  const clientId = data.clientId !== undefined ? data.clientId : current.clientId;
  if (projectId && clientId) throw new ValidationError(BOTH_OWNERS);
  const [row] = await db.update(docs).set(data).where(eq(docs.id, id)).returning();
  return row;
}

export async function deleteDoc(db: Db, actor: Actor, id: string): Promise<void> {
  assertAdmin(actor);
  await db.delete(docs).where(eq(docs.id, id));
}

export async function getDoc(db: Db, id: string) {
  if (!isUuid(id)) throw new NotFoundError('Doc not found.');
  const [doc] = await db.select().from(docs).where(eq(docs.id, id));
  if (!doc) throw new NotFoundError('Doc not found.');
  return { ...doc, content: doc.content as JSONContent | null };
}

export type DocOwner =
  | { kind: 'project'; id: string; name: string }
  | { kind: 'client'; id: string; name: string }
  | { kind: 'company' };

export type DocListRow = { id: string; title: string; owner: DocOwner; updatedAt: Date; createdByName: string | null };

/** Escapes LIKE wildcards so a search for "100%" matches the literal text. */
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export async function listDocs(
  db: Db,
  filters: { projectId?: string; clientId?: string; companyOnly?: boolean; q?: string },
): Promise<DocListRow[]> {
  const where: SQL[] = [];
  if (filters.projectId) where.push(eq(docs.projectId, filters.projectId));
  if (filters.clientId) where.push(eq(docs.clientId, filters.clientId));
  if (filters.companyOnly) where.push(isNull(docs.projectId), isNull(docs.clientId));
  const q = filters.q?.trim();
  if (q) where.push(ilike(docs.title, `%${escapeLike(q)}%`));

  const rows = await db
    .select({
      id: docs.id,
      title: docs.title,
      updatedAt: docs.updatedAt,
      projectId: projects.id,
      projectName: projects.name,
      clientId: clients.id,
      clientName: clients.name,
      createdByName: users.name,
    })
    .from(docs)
    .leftJoin(projects, eq(projects.id, docs.projectId))
    .leftJoin(clients, eq(clients.id, docs.clientId))
    .leftJoin(users, eq(users.id, docs.createdBy))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(docs.updatedAt));

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    updatedAt: r.updatedAt,
    createdByName: r.createdByName,
    owner: r.projectId
      ? { kind: 'project', id: r.projectId, name: r.projectName! }
      : r.clientId
        ? { kind: 'client', id: r.clientId, name: r.clientName! }
        : { kind: 'company' },
  }));
}
