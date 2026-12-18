import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const role = pgEnum('role', ['admin', 'member']);
export const projectStatus = pgEnum('project_status', ['active', 'on_hold', 'completed', 'archived']);
export const taskStatus = pgEnum('task_status', ['backlog', 'todo', 'in_progress', 'review', 'done']);
export const priority = pgEnum('priority', ['low', 'medium', 'high', 'urgent']);

export type Role = (typeof role.enumValues)[number];
export type ProjectStatus = (typeof projectStatus.enumValues)[number];
export type TaskStatus = (typeof taskStatus.enumValues)[number];
export type Priority = (typeof priority.enumValues)[number];

/** Kanban columns, in display order. */
export const TASK_STATUSES: readonly TaskStatus[] = taskStatus.enumValues;

const id = () => uuid('id').primaryKey().defaultRandom();
const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const users = pgTable('users', {
  id: id(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  avatarUrl: text('avatar_url'),
  role: role('role').notNull().default('member'),
  active: boolean('active').notNull().default(true),
  ...timestamps,
});

export const clients = pgTable('clients', {
  id: id(),
  name: text('name').notNull(),
  notes: text('notes'),
  ...timestamps,
});

export const contacts = pgTable(
  'contacts',
  {
    id: id(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    role: text('role'),
    email: text('email'),
    phone: text('phone'),
    ...timestamps,
  },
  (t) => [index('contacts_client_idx').on(t.clientId)],
);

export const projectTypes = pgTable('project_types', {
  id: id(),
  name: text('name').notNull().unique(),
  ...timestamps,
});

export const projects = pgTable(
  'projects',
  {
    id: id(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    leadId: uuid('lead_id').references(() => users.id, { onDelete: 'set null' }),
    typeId: uuid('type_id').references(() => projectTypes.id, { onDelete: 'restrict' }),
    startDate: date('start_date'),
    deadline: date('deadline'),
    status: projectStatus('status').notNull().default('active'),
    ...timestamps,
  },
  (t) => [index('projects_client_idx').on(t.clientId)],
);

export const projectLinks = pgTable('project_links', {
  id: id(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  label: text('label').notNull(),
  url: text('url').notNull(),
  ...timestamps,
});

export const tasks = pgTable(
  'tasks',
  {
    id: id(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    assigneeId: uuid('assignee_id').references(() => users.id, { onDelete: 'set null' }),
    dueDate: date('due_date'),
    priority: priority('priority').notNull().default('medium'),
    status: taskStatus('status').notNull().default('todo'),
    position: integer('position').notNull(),
    ...timestamps,
  },
  (t) => [index('tasks_project_status_idx').on(t.projectId, t.status, t.position)],
);

export const meetings = pgTable('meetings', {
  id: id(),
  title: text('title').notNull(),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
  projectId: uuid('project_id').references(() => projects.id, { onDelete: 'set null' }),
  clientId: uuid('client_id').references(() => clients.id, { onDelete: 'set null' }),
  agenda: jsonb('agenda'),
  notes: jsonb('notes'),
  ...timestamps,
});

export const meetingAttendees = pgTable(
  'meeting_attendees',
  {
    id: id(),
    meetingId: uuid('meeting_id')
      .notNull()
      .references(() => meetings.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'cascade' }),
  },
  (t) => [
    check('attendee_exactly_one', sql`num_nonnulls(${t.userId}, ${t.contactId}) = 1`),
    uniqueIndex('attendee_meeting_user_uq').on(t.meetingId, t.userId),
    uniqueIndex('attendee_meeting_contact_uq').on(t.meetingId, t.contactId),
  ],
);

export const actionItems = pgTable('action_items', {
  id: id(),
  meetingId: uuid('meeting_id')
    .notNull()
    .references(() => meetings.id, { onDelete: 'cascade' }),
  text: text('text').notNull(),
  assigneeId: uuid('assignee_id').references(() => users.id, { onDelete: 'set null' }),
  dueDate: date('due_date'),
  taskId: uuid('task_id')
    .unique()
    .references(() => tasks.id, { onDelete: 'set null' }),
  ...timestamps,
});

export const docs = pgTable(
  'docs',
  {
    id: id(),
    title: text('title').notNull(),
    content: jsonb('content'),
    projectId: uuid('project_id').references(() => projects.id, { onDelete: 'set null' }),
    clientId: uuid('client_id').references(() => clients.id, { onDelete: 'set null' }),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (t) => [check('doc_single_owner', sql`num_nonnulls(${t.projectId}, ${t.clientId}) <= 1`)],
);

export type User = typeof users.$inferSelect;
export type Client = typeof clients.$inferSelect;
export type Contact = typeof contacts.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type Task = typeof tasks.$inferSelect;
export type Meeting = typeof meetings.$inferSelect;
export type ActionItem = typeof actionItems.$inferSelect;
export type Doc = typeof docs.$inferSelect;
