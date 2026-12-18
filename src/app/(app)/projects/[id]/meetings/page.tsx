import Link from 'next/link';
import { Plus } from 'lucide-react';
import { getAuthedDb } from '@/lib/auth/authed-db';
import { listMeetings } from '@/features/meetings/service';
import { MeetingList } from '@/features/meetings/components/meeting-list';
import { EmptyState } from '@/components/empty-state';
import { buttonVariants } from '@/components/ui/button';

export default async function ProjectMeetingsPage({ params }: PageProps<'/projects/[id]/meetings'>) {
  const { id } = await params;
  const meetings = await listMeetings(await getAuthedDb(), { projectId: id });
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Link href={`/meetings/new?project=${id}`} className={buttonVariants({ size: 'sm' })}><Plus className="size-4" /> New meeting</Link>
      </div>
      {meetings.length === 0 ? (
        <EmptyState title="No meetings for this project yet" />
      ) : (
        <MeetingList meetings={meetings} showProject={false} />
      )}
    </div>
  );
}
