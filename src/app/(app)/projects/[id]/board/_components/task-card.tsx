'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CalendarClock } from 'lucide-react';
import type { Priority } from '@/db/schema';
import type { TaskCardData } from '@/features/tasks/service';
import { PRIORITY_LABELS, formatDate } from '@/lib/labels';
import { cn } from '@/lib/utils';

const PRIORITY_DOT: Record<Priority, string> = {
  low: 'bg-slate-400',
  medium: 'bg-sky-500',
  high: 'bg-amber-500',
  urgent: 'bg-red-600',
};

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');
}

export function TaskCardBody({ task, dragging }: { task: TaskCardData; dragging?: boolean }) {
  return (
    <div
      className={cn(
        'rounded-lg border bg-card p-3 text-left shadow-xs transition-shadow',
        dragging && 'rotate-1 shadow-lg ring-1 ring-foreground/10',
      )}
    >
      <p className="text-sm font-medium leading-snug">{task.title}</p>
      <div className="mt-2.5 flex items-center gap-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1" title={`${PRIORITY_LABELS[task.priority]} priority`}>
          <span className={cn('size-2 rounded-full', PRIORITY_DOT[task.priority])} aria-hidden />
          {PRIORITY_LABELS[task.priority]}
        </span>
        {task.dueDate && (
          <span className={cn('inline-flex items-center gap-1', task.isOverdue && 'font-medium text-destructive')}>
            <CalendarClock className="size-3.5" aria-hidden />
            {formatDate(task.dueDate)}
          </span>
        )}
        {task.assignee && (
          <span
            className="ml-auto grid size-6 place-items-center rounded-full bg-muted text-[10px] font-semibold text-foreground"
            title={task.assignee.name}
            aria-label={`Assigned to ${task.assignee.name}`}
          >
            {initials(task.assignee.name)}
          </span>
        )}
      </div>
    </div>
  );
}

export function SortableTaskCard({ task, onOpen }: { task: TaskCardData; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('touch-manipulation', isDragging && 'opacity-40')}
    >
      <button
        type="button"
        className="block w-full cursor-grab rounded-lg focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing"
        onClick={onOpen}
        aria-label={`${task.title}. Open task, or press space to pick up and move`}
        {...attributes}
        {...listeners}
      >
        <TaskCardBody task={task} />
      </button>
    </li>
  );
}
