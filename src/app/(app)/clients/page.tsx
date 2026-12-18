import type { Metadata } from 'next';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { getAuthedDb } from '@/lib/auth/authed-db';
import { listClients } from '@/features/clients/service';
import { PageHeader } from '@/components/page-header';
import { EmptyState } from '@/components/empty-state';
import { buttonVariants } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Clients' };

export default async function ClientsPage() {
  const clients = await listClients(await getAuthedDb());
  return (
    <>
      <PageHeader
        title="Clients"
        description={`${clients.length} client${clients.length === 1 ? '' : 's'}`}
        actions={
          <Link href="/clients/new" className={buttonVariants()}>
            <Plus className="size-4" /> New client
          </Link>
        }
      />
      {clients.length === 0 ? (
        <EmptyState title="No clients yet" description="Add your first client to start creating projects for them.">
          <Link href="/clients/new" className={buttonVariants()}>New client</Link>
        </EmptyState>
      ) : (
        <ul className="divide-y rounded-xl border">
          {clients.map((c) => (
            <li key={c.id}>
              <Link href={`/clients/${c.id}`} className="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-muted/50">
                <span className="truncate font-medium">{c.name}</span>
                <span className="shrink-0 text-sm text-muted-foreground">
                  {c.activeProjectCount} active · {c.projectCount} total
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
