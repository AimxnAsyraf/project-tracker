import type { Metadata } from 'next';
import { getAuthedDb } from '@/lib/auth/authed-db';
import { getMeetingFormOptions } from '@/features/meetings/form-options';
import { MeetingForm } from '@/features/meetings/components/meeting-form';
import { PageHeader } from '@/components/page-header';
import { requireActor } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'New meeting' };

export default async function NewMeetingPage({ searchParams }: PageProps<'/meetings/new'>) {
  const { project, client } = await searchParams;
  const [actor, options] = await Promise.all([requireActor(), getAuthedDb().then(getMeetingFormOptions)]);
  const p = options.projects.find((x) => x.id === project);
  const clientId = p?.clientId ?? (typeof client === 'string' && options.clients.some((c) => c.id === client) ? client : '');
  return (
    <div className="max-w-3xl">
      <PageHeader title="New meeting" />
      <MeetingForm
        {...options}
        initial={{
          title: '', startsAt: '', projectId: p?.id ?? '', clientId, agenda: null, notes: null,
          attendeeUserIds: [actor.id], attendeeContactIds: [],
        }}
      />
    </div>
  );
}
