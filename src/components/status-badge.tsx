import type { ProjectStatus } from '@/db/schema';
import { PROJECT_STATUS_LABELS } from '@/lib/labels';
import { cn } from '@/lib/utils';

const TONE: Record<ProjectStatus, string> = {
  active: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950 dark:text-emerald-300',
  on_hold: 'bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-950 dark:text-amber-300',
  completed: 'bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-950 dark:text-sky-300',
  archived: 'bg-muted text-muted-foreground ring-border',
};

export function StatusBadge({ status, className }: { status: ProjectStatus; className?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', TONE[status], className)}>
      {PROJECT_STATUS_LABELS[status]}
    </span>
  );
}
