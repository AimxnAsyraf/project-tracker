import type { Metadata } from 'next';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { getAuthedDb } from '@/lib/auth/authed-db';
import { projectStatus, type ProjectStatus } from '@/db/schema';
import { listProjectCards } from '@/features/projects/progress';
import { getProjectFormOptions } from '@/features/projects/form-options';
import { PageHeader } from '@/components/page-header';
import { EmptyState } from '@/components/empty-state';
import { buttonVariants } from '@/components/ui/button';
import { ProjectCardView } from './_components/project-card';
import { ProjectFilters } from './_components/project-filters';

export const metadata: Metadata = { title: 'Projects' };

const one = (v: string | string[] | undefined) => (typeof v === 'string' && v ? v : undefined);
const UUID = /^[0-9a-f-]{36}$/i;
const id = (v: string | string[] | undefined) => {
  const s = one(v);
  return s && UUID.test(s) ? s : undefined;
};

export default async function HomePage({ searchParams }: PageProps<'/'>) {
  const sp = await searchParams;
  const status = one(sp.status);
  const filters = {
    clientId: id(sp.client),
    typeId: id(sp.type),
    leadId: id(sp.lead),
    status: projectStatus.enumValues.includes(status as ProjectStatus) ? (status as ProjectStatus) : undefined,
  };
  const db = await getAuthedDb();
  const [cards, options] = await Promise.all([listProjectCards(db, filters), getProjectFormOptions(db)]);
  const filtered = Object.values(filters).some(Boolean);

  return (
    <>
      <PageHeader
        title="Projects"
        description={`${cards.length} project${cards.length === 1 ? '' : 's'}${filters.status ? '' : ' (archived hidden)'}`}
        actions={
          <Link href="/projects/new" className={buttonVariants()}>
            <Plus className="size-4" /> New project
          </Link>
        }
      />
      <ProjectFilters clients={options.clients} types={options.types} users={options.users} />
      {cards.length === 0 ? (
        filtered ? (
          <EmptyState title="No projects match these filters">
            <Link href="/" className={buttonVariants({ variant: 'outline' })}>Clear filters</Link>
          </EmptyState>
        ) : (
          <EmptyState title="No projects yet" description="Create your first project to start tracking its tasks.">
            <Link href="/projects/new" className={buttonVariants()}>New project</Link>
          </EmptyState>
        )
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => (
            <li key={card.id}>
              <ProjectCardView card={card} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
