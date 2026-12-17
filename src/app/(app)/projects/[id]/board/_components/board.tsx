'use client';

import { useId, useRef, useState, useTransition } from 'react';
import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, closestCorners, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragOverEvent, type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { TASK_STATUSES, type TaskStatus } from '@/db/schema';
import type { Board as BoardData, TaskCardData } from '@/features/tasks/service';
import { createTaskAction, moveTaskAction } from '@/features/tasks/actions';
import { TASK_STATUS_LABELS } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { SortableTaskCard, TaskCardBody } from './task-card';
import { TaskDialog } from './task-dialog';

type Option = { id: string; name: string };
const COLUMN_PREFIX = 'column:';

function findColumn(board: BoardData, id: string): TaskStatus | undefined {
  if (id.startsWith(COLUMN_PREFIX)) return id.slice(COLUMN_PREFIX.length) as TaskStatus;
  return TASK_STATUSES.find((s) => board[s].some((t) => t.id === id));
}

function Column({
  status,
  tasks,
  onOpen,
  onAdd,
}: {
  status: TaskStatus;
  tasks: TaskCardData[];
  onOpen: (task: TaskCardData) => void;
  onAdd: (status: TaskStatus, title: string) => Promise<boolean>;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `${COLUMN_PREFIX}${status}` });
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [pending, start] = useTransition();
  return (
    <section
      aria-label={TASK_STATUS_LABELS[status]}
      className={cn('flex w-72 shrink-0 flex-col rounded-xl bg-muted/50 p-2 lg:w-auto lg:min-w-0 lg:flex-1', isOver && 'ring-2 ring-ring/30')}
    >
      <header className="flex items-center justify-between px-1.5 pb-2 pt-1">
        <h2 className="text-sm font-semibold">{TASK_STATUS_LABELS[status]}</h2>
        <span className="text-xs tabular-nums text-muted-foreground">{tasks.length}</span>
      </header>
      <SortableContext id={status} items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <ul ref={setNodeRef} className="flex min-h-16 flex-1 flex-col gap-2">
          {tasks.map((t) => <SortableTaskCard key={t.id} task={t} onOpen={() => onOpen(t)} />)}
        </ul>
      </SortableContext>
      {adding ? (
        <form
          className="mt-2 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              if (await onAdd(status, title)) setTitle('');
            });
          }}
        >
          <Input autoFocus aria-label={`New task in ${TASK_STATUS_LABELS[status]}`} placeholder="Task title" value={title} maxLength={200}
            onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setAdding(false)} />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={pending || !title.trim()}>Add</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
          </div>
        </form>
      ) : (
        <Button variant="ghost" size="sm" className="mt-2 justify-start text-muted-foreground" onClick={() => setAdding(true)}>
          <Plus className="size-4" /> Add task
        </Button>
      )}
    </section>
  );
}

export function Board({
  projectId,
  initial,
  users,
  isAdmin,
  sourceMeetings = {},
}: {
  projectId: string;
  initial: BoardData;
  users: Option[];
  isAdmin: boolean;
  sourceMeetings?: Record<string, { id: string; title: string }>;
}) {
  const [board, setBoard] = useState(initial);
  const [activeTask, setActiveTask] = useState<TaskCardData | null>(null);
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const snapshot = useRef<BoardData | null>(null);
  const dndId = useId();

  // Server data wins whenever it changes (after any save or refresh).
  const [prevInitial, setPrevInitial] = useState(initial);
  if (initial !== prevInitial) {
    setPrevInitial(initial);
    setBoard(initial);
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragStart({ active }: DragStartEvent) {
    snapshot.current = board;
    const col = findColumn(board, String(active.id));
    setActiveTask(col ? board[col].find((t) => t.id === active.id) ?? null : null);
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    const from = findColumn(board, String(active.id));
    const to = findColumn(board, String(over.id));
    if (!from || !to || from === to) return;
    setBoard((b) => {
      const task = b[from].find((t) => t.id === active.id);
      if (!task) return b;
      const overIndex = b[to].findIndex((t) => t.id === over.id);
      const index = overIndex >= 0 ? overIndex : b[to].length;
      const dest = [...b[to]];
      dest.splice(index, 0, { ...task, status: to });
      return { ...b, [from]: b[from].filter((t) => t.id !== active.id), [to]: dest };
    });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    setActiveTask(null);
    const before = snapshot.current;
    snapshot.current = null;
    if (!over || !before) return void (before && setBoard(before));
    const id = String(active.id);
    const col = findColumn(board, id);
    if (!col) return;
    let next = board;
    const oldIndex = board[col].findIndex((t) => t.id === id);
    const overIndex = board[col].findIndex((t) => t.id === over.id);
    if (overIndex >= 0 && overIndex !== oldIndex) {
      next = { ...board, [col]: arrayMove(board[col], oldIndex, overIndex) };
      setBoard(next);
    }
    const index = next[col].findIndex((t) => t.id === id);
    const originalCol = findColumn(before, id);
    const originalIndex = originalCol ? before[originalCol].findIndex((t) => t.id === id) : -1;
    if (originalCol === col && originalIndex === index) return;
    moveTaskAction(projectId, id, col, index).then((res) => {
      if (!res.ok) {
        toast.error(res.error);
        setBoard(before);
      }
    });
  }

  async function addTask(status: TaskStatus, title: string) {
    const res = await createTaskAction(projectId, { title, status });
    if (!res.ok) toast.error(res.error);
    return res.ok;
  }

  const openTask = openTaskId ? TASK_STATUSES.flatMap((s) => board[s]).find((t) => t.id === openTaskId) ?? null : null;

  return (
    <>
      <DndContext
        id={dndId}
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          if (snapshot.current) setBoard(snapshot.current);
          snapshot.current = null;
          setActiveTask(null);
        }}
      >
        <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 md:-mx-8 md:px-8 lg:mx-0 lg:px-0">
          {TASK_STATUSES.map((status) => (
            <Column key={status} status={status} tasks={board[status]} onOpen={(t) => setOpenTaskId(t.id)} onAdd={addTask} />
          ))}
        </div>
        <DragOverlay>{activeTask ? <TaskCardBody task={activeTask} dragging /> : null}</DragOverlay>
      </DndContext>
      <TaskDialog
        projectId={projectId}
        task={openTask}
        users={users}
        isAdmin={isAdmin}
        onClose={() => setOpenTaskId(null)}
        extra={
          openTask && sourceMeetings[openTask.id] ? (
            <p className="text-sm text-muted-foreground">
              From meeting:{' '}
              <Link className="font-medium text-foreground hover:underline" href={`/meetings/${sourceMeetings[openTask.id].id}`}>
                {sourceMeetings[openTask.id].title}
              </Link>
            </p>
          ) : null
        }
      />
    </>
  );
}
