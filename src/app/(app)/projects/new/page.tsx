import type { Metadata } from 'next';
import Link from 'next/link';
import { getAuthedDb } from '@/lib/auth/authed-db';
import { getProjectFormOptions } from '@/features/projects/form-options';
import { ProjectForm } from '@/features/projects/components/project-form';
import { PageHeader } from '@/components/page-header';
import { EmptyState } from '@/components/empty-state';
import { buttonVariants } from '@/components/ui/button';

export const metadata: Metadata = { title: 'New project' };

export default async function NewProjectPage({ searchParams }: PageProps<'/projects/new'>) {
  const { client } = await searchParams;
  const options = await getProjectFormOptions(await getAuthedDb());
  return (
    <div className="max-w-2xl">
      <PageHeader title="New project" />
      {options.clients.length === 0 ? (
        <EmptyState title="Add a client first" description="Every project belongs to a client.">
          <Link href="/clients/new" className={buttonVariants()}>New client</Link>
        </EmptyState>
      ) : (
        <ProjectForm
          {...options}
          initial={{
            name: '', clientId: typeof client === 'string' ? client : '', leadId: '', typeId: '',
            startDate: '', deadline: '', status: 'active',
          }}
        />
      )}
    </div>
  );
}
