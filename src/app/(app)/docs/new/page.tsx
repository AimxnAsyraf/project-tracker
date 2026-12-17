import type { Metadata } from 'next';
import { getDb } from '@/db';
import { getDocOwnerOptions } from '@/features/docs/form-options';
import { PageHeader } from '@/components/page-header';
import { NewDocForm } from './new-doc-form';

export const metadata: Metadata = { title: 'New doc' };

export default async function NewDocPage({ searchParams }: PageProps<'/docs/new'>) {
  const { project, client } = await searchParams;
  const options = await getDocOwnerOptions(await getDb());
  const owner =
    typeof project === 'string' && options.projects.some((p) => p.id === project) ? `project:${project}`
    : typeof client === 'string' && options.clients.some((c) => c.id === client) ? `client:${client}`
    : '';
  return (
    <div className="max-w-xl">
      <PageHeader title="New doc" />
      <NewDocForm {...options} initialOwner={owner} />
    </div>
  );
}
