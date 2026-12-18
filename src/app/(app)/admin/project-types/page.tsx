import type { Metadata } from 'next';
import { getAuthedDb } from '@/lib/auth/authed-db';
import { listProjectTypes } from '@/features/projects/service';
import { deleteProjectTypeAction } from '@/features/projects/actions';
import { PageHeader } from '@/components/page-header';
import { ConfirmDelete } from '@/components/confirm-delete';
import { requireAdminPage } from '@/lib/require-admin';
import { AddTypeForm } from './add-type-form';

export const metadata: Metadata = { title: 'Project types' };

export default async function ProjectTypesPage() {
  await requireAdminPage();
  const types = await listProjectTypes(await getAuthedDb());
  return (
    <div className="max-w-xl">
      <PageHeader title="Project types" description="Used to group and filter projects." />
      <ul className="mb-4 divide-y rounded-xl border">
        {types.map((t) => (
          <li key={t.id} className="flex items-center justify-between px-4 py-2">
            <span className="text-sm font-medium">{t.name}</span>
            <ConfirmDelete iconOnly label={`Delete ${t.name}`} description="Types used by projects can't be deleted." action={deleteProjectTypeAction.bind(null, t.id)} />
          </li>
        ))}
        {types.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted-foreground">No types yet.</li>}
      </ul>
      <AddTypeForm />
    </div>
  );
}
