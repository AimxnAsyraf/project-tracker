import type { Metadata } from 'next';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { getAuthedDb } from '@/lib/auth/authed-db';
import { listDocs } from '@/features/docs/service';
import { getDocOwnerOptions } from '@/features/docs/form-options';
import { DocList } from '@/features/docs/components/doc-list';
import { decodeOwner } from '@/features/docs/owner';
import { PageHeader } from '@/components/page-header';
import { EmptyState } from '@/components/empty-state';
import { buttonVariants } from '@/components/ui/button';
import { DocFilters } from './doc-filters';

export const metadata: Metadata = { title: 'Docs' };

export default async function DocsPage({ searchParams }: PageProps<'/docs'>) {
  const sp = await searchParams;
  const q = typeof sp.q === 'string' ? sp.q.slice(0, 100) : '';
  const owner = typeof sp.owner === 'string' ? sp.owner : '';
  const UUID = /^[0-9a-f-]{36}$/i;
  const { projectId, clientId } = decodeOwner(owner);
  const filters = {
    q,
    companyOnly: owner === 'company',
    projectId: projectId && UUID.test(projectId) ? projectId : undefined,
    clientId: clientId && UUID.test(clientId) ? clientId : undefined,
  };
  const db = await getAuthedDb();
  const [docs, options] = await Promise.all([listDocs(db, filters), getDocOwnerOptions(db)]);
  const filtered = !!(q || owner);
  return (
    <>
      <PageHeader
        title="Docs"
        description="Briefs, specs and SOPs."
        actions={<Link href="/docs/new" className={buttonVariants()}><Plus className="size-4" /> New doc</Link>}
      />
      <DocFilters {...options} />
      {docs.length === 0 ? (
        <EmptyState title={filtered ? 'No docs match' : 'No docs yet'} description={filtered ? undefined : 'Write a brief, spec or SOP.'} />
      ) : (
        <DocList docs={docs} />
      )}
    </>
  );
}
