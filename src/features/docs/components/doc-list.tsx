import Link from 'next/link';
import { FileText } from 'lucide-react';
import { LocalDateTime } from '@/components/local-date-time';
import type { DocListRow } from '../service';

export function ownerLabel(o: DocListRow['owner']) {
  return o.kind === 'company' ? 'Company-wide' : o.name;
}

export function DocList({ docs, showOwner = true }: { docs: DocListRow[]; showOwner?: boolean }) {
  return (
    <ul className="divide-y rounded-xl border">
      {docs.map((d) => (
        <li key={d.id}>
          <Link href={`/docs/${d.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50">
            <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{d.title}</span>
              {showOwner && <span className="block truncate text-xs text-muted-foreground">{ownerLabel(d.owner)}</span>}
            </span>
            <span className="hidden shrink-0 text-xs text-muted-foreground sm:block">
              Updated <LocalDateTime value={d.updatedAt} dateOnly />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
