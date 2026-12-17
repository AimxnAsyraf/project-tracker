import type { Metadata } from 'next';
import { getAuthedDb } from '@/lib/auth/authed-db';
import { getMeetingFormOptions } from '@/features/meetings/form-options';
import { MeetingForm } from '@/features/meetings/components/meeting-form';
import { PageHeader } from '@/components/page-header';
import { loadMeeting } from '../load';

export const metadata: Metadata = { title: 'Edit meeting' };

export default async function EditMeetingPage({ params }: PageProps<'/meetings/[id]/edit'>) {
  const { id } = await params;
  const [meeting, options] = await Promise.all([loadMeeting(id), getAuthedDb().then(getMeetingFormOptions)]);
  // Keep attendees who have since been deactivated, so saving doesn't silently drop them.
  const users = [...options.users, ...meeting.attendees.users.filter((u) => !options.users.some((o) => o.id === u.id))];
  return (
    <div className="max-w-3xl">
      <PageHeader title="Edit meeting" />
      <MeetingForm
        meetingId={meeting.id}
        {...options}
        users={users}
        initial={{
          title: meeting.title,
          startsAt: meeting.startsAt.toISOString(),
          projectId: meeting.projectId ?? '',
          clientId: meeting.clientId ?? '',
          agenda: meeting.agenda,
          notes: meeting.notes,
          attendeeUserIds: meeting.attendees.users.map((u) => u.id),
          attendeeContactIds: meeting.attendees.contacts.map((c) => c.id),
        }}
      />
    </div>
  );
}
