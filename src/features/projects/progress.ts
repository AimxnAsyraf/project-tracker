import { alias } from 'drizzle-orm/pg-core';
import { and, asc, eq, ne, sql, type SQL } from 'drizzle-orm';
import type { Db } from '@/db';
import { clients, projects, projectTypes, tasks, users, type ProjectStatus } from '@/db/schema';
import { todayISO } from '@/lib/labels';

/** Percentage of tasks in Done, as an integer 0–100. A project with no tasks is 0%. */
export function computeProgress(done: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((done / total) * 100);
}

export type ProjectCard = {
  id: string;
  name: string;
  clientName: string;
  typeName: string | null;
  leadName: string | null;
  deadline: string | null;
  status: ProjectStatus;
  progress: number;
  taskCount: number;
  isOverdue: boolean;
};

export type ProjectCardFilters = {
  clientId?: string;
  typeId?: string;
  status?: ProjectStatus;
  leadId?: string;
};

const lead = alias(users, 'lead');

/** Home-page cards. Archived projects are hidden unless `status: 'archived'` is asked for. */
export async function listProjectCards(
  db: Db,
  filters: ProjectCardFilters,
  today: string = todayISO(),
): Promise<ProjectCard[]> {
  const where: SQL[] = [filters.status ? eq(projects.status, filters.status) : ne(projects.status, 'archived')];
  if (filters.clientId) where.push(eq(projects.clientId, filters.clientId));
  if (filters.typeId) where.push(eq(projects.typeId, filters.typeId));
  if (filters.leadId) where.push(eq(projects.leadId, filters.leadId));

  const rows = await db
    .select({
      id: projects.id,
      name: projects.name,
      clientName: clients.name,
      typeName: projectTypes.name,
      leadName: lead.name,
      deadline: projects.deadline,
      status: projects.status,
      total: sql<number>`count(${tasks.id})::int`,
      done: sql<number>`count(${tasks.id}) filter (where ${tasks.status} = 'done')::int`,
    })
    .from(projects)
    .innerJoin(clients, eq(clients.id, projects.clientId))
    .leftJoin(projectTypes, eq(projectTypes.id, projects.typeId))
    .leftJoin(lead, eq(lead.id, projects.leadId))
    .leftJoin(tasks, eq(tasks.projectId, projects.id))
    .where(and(...where))
    .groupBy(projects.id, clients.name, projectTypes.name, lead.name)
    .orderBy(sql`${projects.deadline} asc nulls last`, asc(sql`lower(${projects.name})`));

  return rows.map(({ total, done, ...r }) => ({
    ...r,
    progress: computeProgress(done, total),
    taskCount: total,
    isOverdue: !!r.deadline && r.deadline < today && r.status !== 'completed' && r.status !== 'archived',
  }));
}
