import Link from 'next/link';
import { LocalDateTime } from '@/components/local-date-time';
import type { MeetingListRow } from '../service';

export function MeetingList({ meetings, showProject = true }: { meetings: MeetingListRow[]; showProject?: boolean }) {
  return (
    <ul className="divide-y rounded-xl border">
      {meetings.map((m) => (
        <li key={m.id}>
          <Link href={`/meetings/${m.id}`} className="flex flex-col gap-0.5 px-4 py-3 hover:bg-muted/50 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <span className="min-w-0">
              <span className="block truncate font-medium">{m.title}</span>
              {showProject && (
                <span className="block truncate text-xs text-muted-foreground">
                  {[m.client?.name, m.project?.name].filter(Boolean).join(' · ') || 'Internal'}
                </span>
              )}
            </span>
            <span className="shrink-0 text-sm text-muted-foreground"><LocalDateTime value={m.startsAt} /></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
