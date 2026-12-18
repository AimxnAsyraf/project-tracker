import Link from 'next/link';
import { Plus } from 'lucide-react';
import { getAuthedDb } from '@/lib/auth/authed-db';
import { listDocs } from '@/features/docs/service';
import { DocList } from '@/features/docs/components/doc-list';
import { EmptyState } from '@/components/empty-state';
import { buttonVariants } from '@/components/ui/button';

export default async function ProjectDocsPage({ params }: PageProps<'/projects/[id]/docs'>) {
  const { id } = await params;
  const docs = await listDocs(await getAuthedDb(), { projectId: id });
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Link href={`/docs/new?project=${id}`} className={buttonVariants({ size: 'sm' })}><Plus className="size-4" /> New doc</Link>
      </div>
      {docs.length === 0 ? <EmptyState title="No docs for this project yet" /> : <DocList docs={docs} showOwner={false} />}
    </div>
  );
}
