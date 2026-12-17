import Link from 'next/link';
import { CalendarClock, UserRound } from 'lucide-react';
import { StatusBadge } from '@/components/status-badge';
import type { ProjectCard } from '@/features/projects/progress';
import { formatDate } from '@/lib/labels';
import { cn } from '@/lib/utils';

export function ProjectCardView({ card }: { card: ProjectCard }) {
  return (
    <Link
      href={`/projects/${card.id}/board`}
      className="group flex h-full flex-col gap-4 rounded-xl border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-muted-foreground">{card.clientName}</p>
          <h2 className="mt-0.5 line-clamp-2 font-semibold leading-snug group-hover:underline">{card.name}</h2>
        </div>
        <StatusBadge status={card.status} className="shrink-0" />
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {card.typeName && <span className="rounded-full border px-2 py-0.5">{card.typeName}</span>}
        <span className="inline-flex items-center gap-1">
          <UserRound className="size-3.5" aria-hidden /> {card.leadName ?? 'No lead'}
        </span>
        <span className={cn('inline-flex items-center gap-1', card.isOverdue && 'font-medium text-destructive')}>
          <CalendarClock className="size-3.5" aria-hidden />
          {card.deadline ? `${card.isOverdue ? 'Overdue · ' : 'Due '}${formatDate(card.deadline)}` : 'No deadline'}
        </span>
      </div>

      <div className="mt-auto space-y-1.5">
        <div className="flex justify-between text-xs">
          <span className="text-muted-foreground">{card.taskCount} task{card.taskCount === 1 ? '' : 's'}</span>
          <span className="font-medium tabular-nums">{card.progress}%</span>
        </div>
        <div
          className="h-1.5 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label={`${card.name} progress`}
          aria-valuenow={card.progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={cn('h-full rounded-full bg-foreground transition-all', card.progress === 100 && 'bg-emerald-600')}
            style={{ width: `${card.progress}%` }}
          />
        </div>
      </div>
    </Link>
  );
}
