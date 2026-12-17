import { asc, count, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '@/db';
import { clients, contacts, projects, type Client, type Contact } from '@/db/schema';
import { assertAdmin, type Actor } from '@/lib/auth/actor';
import { ConflictError, NotFoundError } from '@/lib/errors';
import { optionalText, parse, isUuid } from '@/lib/validate';
import { listMeetings } from '@/features/meetings/service';
import { listDocs } from '@/features/docs/service';

const clientSchema = z.object({
  name: z.string().trim().min(1, 'Client name is required.').max(120, 'Client name is too long (max 120).'),
  notes: optionalText,
});

const contactSchema = z.object({
  name: z.string().trim().min(1, 'Contact name is required.').max(120, 'Contact name is too long.'),
  role: optionalText,
  email: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v && v.trim() ? v.trim().toLowerCase() : null))
    .pipe(z.string().email('Enter a valid email address.').nullable()),
  phone: optionalText,
});

export type ClientInput = { name: string; notes?: string | null };
export type ContactInput = { name: string; role?: string | null; email?: string | null; phone?: string | null };

export async function createClient(db: Db, _actor: Actor, input: ClientInput): Promise<Client> {
  const [row] = await db.insert(clients).values(parse(clientSchema, input)).returning();
  return row;
}

export async function updateClient(db: Db, _actor: Actor, id: string, patch: Partial<ClientInput>): Promise<Client> {
  const data = parse(clientSchema.partial(), patch);
  const [row] = await db.update(clients).set(data).where(eq(clients.id, id)).returning();
  if (!row) throw new NotFoundError('Client not found.');
  return row;
}

export async function deleteClient(db: Db, actor: Actor, id: string): Promise<void> {
  assertAdmin(actor);
  const [{ n }] = await db.select({ n: count() }).from(projects).where(eq(projects.clientId, id));
  if (n > 0) {
    throw new ConflictError(`Remove or reassign this client's ${n} project${n === 1 ? '' : 's'} first.`);
  }
  const deleted = await db.delete(clients).where(eq(clients.id, id)).returning({ id: clients.id });
  if (deleted.length === 0) throw new NotFoundError('Client not found.');
}

export async function addContact(db: Db, _actor: Actor, clientId: string, input: ContactInput): Promise<Contact> {
  const data = parse(contactSchema, input);
  const [client] = await db.select({ id: clients.id }).from(clients).where(eq(clients.id, clientId));
  if (!client) throw new NotFoundError('Client not found.');
  const [row] = await db.insert(contacts).values({ ...data, clientId }).returning();
  return row;
}

export async function updateContact(db: Db, _actor: Actor, id: string, patch: Partial<ContactInput>): Promise<Contact> {
  const data = parse(contactSchema.partial(), patch);
  const [row] = await db.update(contacts).set(data).where(eq(contacts.id, id)).returning();
  if (!row) throw new NotFoundError('Contact not found.');
  return row;
}

export async function deleteContact(db: Db, actor: Actor, id: string): Promise<void> {
  assertAdmin(actor);
  await db.delete(contacts).where(eq(contacts.id, id));
}

export type ClientListRow = { id: string; name: string; projectCount: number; activeProjectCount: number };

export async function listClients(db: Db): Promise<ClientListRow[]> {
  return db
    .select({
      id: clients.id,
      name: clients.name,
      projectCount: sql<number>`count(${projects.id})::int`,
      activeProjectCount: sql<number>`count(${projects.id}) filter (where ${projects.status} = 'active')::int`,
    })
    .from(clients)
    .leftJoin(projects, eq(projects.clientId, clients.id))
    .groupBy(clients.id)
    .orderBy(asc(sql`lower(${clients.name})`));
}

export async function listContactsForClient(db: Db, clientId: string): Promise<Contact[]> {
  return db.select().from(contacts).where(eq(contacts.clientId, clientId)).orderBy(asc(contacts.name));
}

export async function getClientOverview(db: Db, id: string) {
  if (!isUuid(id)) throw new NotFoundError('Client not found.');
  const [client] = await db.select().from(clients).where(eq(clients.id, id));
  if (!client) throw new NotFoundError('Client not found.');
  const [clientContacts, clientProjects, clientMeetings, clientDocs] = await Promise.all([
    listContactsForClient(db, id),
    db
      .select({ id: projects.id, name: projects.name, status: projects.status, deadline: projects.deadline })
      .from(projects)
      .where(eq(projects.clientId, id))
      .orderBy(asc(projects.name)),
    listMeetings(db, { clientId: id }),
    listDocs(db, { clientId: id }),
  ]);
  return { client, contacts: clientContacts, projects: clientProjects, meetings: clientMeetings, docs: clientDocs };
}

/** All contacts with their client id, for attendee pickers. */
export async function listAllContacts(db: Db) {
  return db
    .select({ id: contacts.id, name: contacts.name, clientId: contacts.clientId })
    .from(contacts)
    .orderBy(asc(contacts.name));
}
