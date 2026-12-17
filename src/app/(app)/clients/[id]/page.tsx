import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getAuthedDb } from '@/lib/auth/authed-db';
import { getClientOverview } from '@/features/clients/service';
import { deleteClientAction } from '@/features/clients/actions';
import { PageHeader } from '@/components/page-header';
import { ConfirmDelete } from '@/components/confirm-delete';
import { StatusBadge } from '@/components/status-badge';
import { buttonVariants } from '@/components/ui/button';
import { requireActor } from '@/lib/auth/session';
import { NotFoundError } from '@/lib/errors';
import { formatDate } from '@/lib/labels';
import { MeetingList } from '@/features/meetings/components/meeting-list';
import { DocList } from '@/features/docs/components/doc-list';
import { ClientDetailsForm, ContactsSection } from './client-forms';

async function load(id: string) {
  try {
    return await getClientOverview(await getAuthedDb(), id);
  } catch (err) {
    if (err instanceof NotFoundError) notFound();
    throw err;
  }
}

export async function generateMetadata({ params }: PageProps<'/clients/[id]'>): Promise<Metadata> {
  const { id } = await params;
  const { client } = await load(id);
  return { title: client.name };
}

export default async function ClientPage({ params }: PageProps<'/clients/[id]'>) {
  const { id } = await params;
  const actor = await requireActor();
  const { client, contacts, projects, meetings, docs } = await load(id);
  return (
    <>
      <PageHeader
        title={client.name}
        description={<Link href="/clients" className="hover:underline">← All clients</Link>}
        actions={
          actor.role === 'admin' && (
            <ConfirmDelete
              label="Delete client"
              description={`This deletes ${client.name} and its contacts. Clients with projects can't be deleted.`}
              action={deleteClientAction.bind(null, client.id)}
              redirectTo="/clients"
            />
          )
        }
      />
      <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr]">
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Details</h2>
          <ClientDetailsForm client={{ id: client.id, name: client.name, notes: client.notes ?? '' }} />
        </section>
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Projects</h2>
            <Link href={`/projects/new?client=${client.id}`} className={buttonVariants({ size: 'sm', variant: 'outline' })}>New project</Link>
          </div>
          {projects.length === 0 ? (
            <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">No projects yet.</p>
          ) : (
            <ul className="divide-y rounded-xl border">
              {projects.map((p) => (
                <li key={p.id}>
                  <Link href={`/projects/${p.id}/board`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-muted/50">
                    <span className="truncate font-medium">{p.name}</span>
                    <span className="flex shrink-0 items-center gap-3 text-sm text-muted-foreground">
                      <span className="hidden sm:inline">Due {formatDate(p.deadline)}</span>
                      <StatusBadge status={p.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <section className="mt-10 space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Contacts</h2>
        <ContactsSection
          clientId={client.id}
          isAdmin={actor.role === 'admin'}
          contacts={contacts.map((c) => ({ id: c.id, name: c.name, role: c.role ?? '', email: c.email ?? '', phone: c.phone ?? '' }))}
        />
      </section>
      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Meetings</h2>
            <Link href={`/meetings/new?client=${client.id}`} className={buttonVariants({ size: 'sm', variant: 'outline' })}>New meeting</Link>
          </div>
          {meetings.length === 0 ? (
            <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">No meetings yet.</p>
          ) : (
            <MeetingList meetings={meetings} />
          )}
        </section>
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Docs</h2>
            <Link href={`/docs/new?client=${client.id}`} className={buttonVariants({ size: 'sm', variant: 'outline' })}>New doc</Link>
          </div>
          {docs.length === 0 ? (
            <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">No client docs yet.</p>
          ) : (
            <DocList docs={docs} showOwner={false} />
          )}
        </section>
      </div>
    </>
  );
}
