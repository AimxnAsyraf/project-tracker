import type { Metadata } from 'next';
import Link from 'next/link';
import { Pencil } from 'lucide-react';
import { getAuthedDb } from '@/lib/auth/authed-db';
import { listUsers } from '@/features/users/service';
import { deleteMeetingAction } from '@/features/meetings/actions';
import { ConfirmDelete } from '@/components/confirm-delete';
import { LocalDateTime } from '@/components/local-date-time';
import { PageHeader } from '@/components/page-header';
import { RichTextView } from '@/components/rich-text-editor';
import { buttonVariants } from '@/components/ui/button';
import { requireActor } from '@/lib/auth/session';
import { loadMeeting } from './load';
import { ActionItems } from './action-items';

export async function generateMetadata({ params }: PageProps<'/meetings/[id]'>): Promise<Metadata> {
  const { id } = await params;
  return { title: (await loadMeeting(id)).title };
}

export default async function MeetingPage({ params }: PageProps<'/meetings/[id]'>) {
  const { id } = await params;
  const [actor, meeting, users] = await Promise.all([requireActor(), loadMeeting(id), getAuthedDb().then(listUsers)]);
  const isAdmin = actor.role === 'admin';
  return (
    <div className="max-w-4xl">
      <PageHeader
        title={meeting.title}
        description={
          <span className="flex flex-wrap gap-x-2">
            <LocalDateTime value={meeting.startsAt} />
            {meeting.client && <>· <Link className="hover:underline" href={`/clients/${meeting.client.id}`}>{meeting.client.name}</Link></>}
            {meeting.project && <>· <Link className="hover:underline" href={`/projects/${meeting.project.id}/board`}>{meeting.project.name}</Link></>}
          </span>
        }
        actions={
          <>
            <Link href={`/meetings/${meeting.id}/edit`} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
              <Pencil className="size-4" /> Edit
            </Link>
            {isAdmin && (
              <ConfirmDelete
                label="Delete meeting"
                description="Deletes the notes and action items. Tasks already created from it stay on the board."
                action={deleteMeetingAction.bind(null, meeting.id)}
                redirectTo="/meetings"
              />
            )}
          </>
        }
      />
      <div className="grid gap-8 md:grid-cols-[1fr_15rem]">
        <div className="min-w-0 space-y-8">
          <section className="space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Agenda</h2>
            <RichTextView value={meeting.agenda} empty="No agenda." />
          </section>
          <section className="space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Notes</h2>
            <RichTextView value={meeting.notes} empty="No notes yet." />
          </section>
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Action items</h2>
            <ActionItems
              meetingId={meeting.id}
              hasProject={!!meeting.project}
              projectId={meeting.project?.id ?? null}
              isAdmin={isAdmin}
              users={users.filter((u) => u.active).map((u) => ({ id: u.id, name: u.name }))}
              items={meeting.actionItems}
            />
          </section>
        </div>
        <aside className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Attendees</h2>
          {meeting.attendees.users.length + meeting.attendees.contacts.length === 0 ? (
            <p className="text-sm text-muted-foreground">No attendees recorded.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {meeting.attendees.users.map((u) => <li key={u.id}>{u.name} <span className="text-xs text-muted-foreground">· Team</span></li>)}
              {meeting.attendees.contacts.map((c) => (
                <li key={c.id}>{c.name} <span className="text-xs text-muted-foreground">· {meeting.client?.name ?? 'Client'}{c.role ? `, ${c.role}` : ''}</span></li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
