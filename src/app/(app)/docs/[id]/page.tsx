import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { getAuthedDb } from '@/lib/auth/authed-db';
import { getDoc } from '@/features/docs/service';
import { getDocOwnerOptions } from '@/features/docs/form-options';
import { encodeOwner } from '@/features/docs/owner';
import { requireActor } from '@/lib/auth/session';
import { NotFoundError } from '@/lib/errors';
import { DocEditor } from './doc-editor';

const load = cache(async (id: string) => {
  try {
    return await getDoc(await getAuthedDb(), id);
  } catch (err) {
    if (err instanceof NotFoundError) notFound();
    throw err;
  }
});

export async function generateMetadata({ params }: PageProps<'/docs/[id]'>): Promise<Metadata> {
  const { id } = await params;
  return { title: (await load(id)).title };
}

export default async function DocPage({ params }: PageProps<'/docs/[id]'>) {
  const { id } = await params;
  const [actor, doc, options] = await Promise.all([requireActor(), load(id), getAuthedDb().then(getDocOwnerOptions)]);
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/docs" className="text-sm text-muted-foreground hover:underline">← All docs</Link>
      <DocEditor
        key={doc.id}
        doc={{ id: doc.id, title: doc.title, owner: encodeOwner(doc), content: doc.content, updatedAt: doc.updatedAt.toISOString() }}
        isAdmin={actor.role === 'admin'}
        {...options}
      />
    </div>
  );
}
