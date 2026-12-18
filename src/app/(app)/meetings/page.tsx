import type { Metadata } from 'next';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { getAuthedDb } from '@/lib/auth/authed-db';
import { listMeetings } from '@/features/meetings/service';
import { MeetingList } from '@/features/meetings/components/meeting-list';
import { listClients } from '@/features/clients/service';
import { PageHeader } from '@/components/page-header';
import { EmptyState } from '@/components/empty-state';
import { buttonVariants } from '@/components/ui/button';
import { ClientFilter } from './client-filter';

export const metadata: Metadata = { title: 'Meetings' };

export default async function MeetingsPage({ searchParams }: PageProps<'/meetings'>) {
  const { client } = await searchParams;
  const clientId = typeof client === 'string' && /^[0-9a-f-]{36}$/i.test(client) ? client : undefined;
  const db = await getAuthedDb();
  const [meetings, clients] = await Promise.all([listMeetings(db, { clientId }), listClients(db)]);
  return (
    <>
      <PageHeader
        title="Meetings"
        description="Notes, attendees and action items."
        actions={<Link href="/meetings/new" className={buttonVariants()}><Plus className="size-4" /> New meeting</Link>}
      />
      <ClientFilter clients={clients.map((c) => ({ id: c.id, name: c.name }))} />
      {meetings.length === 0 ? (
        <EmptyState title={clientId ? 'No meetings for this client' : 'No meetings yet'} description="Record a meeting to keep notes and turn action items into tasks." />
      ) : (
        <MeetingList meetings={meetings} />
      )}
    </>
  );
}
