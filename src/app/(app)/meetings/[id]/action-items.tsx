'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, ListPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/native-select';
import { ConfirmDelete } from '@/components/confirm-delete';
import { useAction } from '@/components/use-action';
import type { TaskStatus } from '@/db/schema';
import { addActionItemAction, convertActionItemAction, deleteActionItemAction } from '@/features/meetings/actions';
import { TASK_STATUS_LABELS, formatDate } from '@/lib/labels';

type Item = {
  id: string;
  text: string;
  dueDate: string | null;
  assigneeName: string | null;
  taskId: string | null;
  taskStatus: TaskStatus | null;
};

function ItemRow({ item, meetingId, hasProject, projectId, isAdmin }: { item: Item; meetingId: string; hasProject: boolean; projectId: string | null; isAdmin: boolean }) {
  const [pending, run] = useAction();
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{item.text}</p>
        <p className="text-xs text-muted-foreground">
          {[item.assigneeName ?? 'Unassigned', item.dueDate ? `due ${formatDate(item.dueDate)}` : null].filter(Boolean).join(' · ')}
        </p>
      </div>
      {item.taskId ? (
        projectId ? (
          <Link href={`/projects/${projectId}/board`} className="inline-flex items-center gap-1 text-sm font-medium hover:underline">
            View task ({item.taskStatus ? TASK_STATUS_LABELS[item.taskStatus] : 'removed'}) <ArrowUpRight className="size-3.5" />
          </Link>
        ) : (
          <span className="text-sm text-muted-foreground">Task created</span>
        )
      ) : (
        <span title={hasProject ? undefined : 'Link this meeting to a project first.'}>
          <Button
            size="sm"
            variant="outline"
            disabled={pending || !hasProject}
            onClick={() => run(() => convertActionItemAction(meetingId, item.id), { success: 'Task added to the board.' })}
          >
            <ListPlus className="size-4" /> Create task
          </Button>
        </span>
      )}
      {isAdmin && (
        <ConfirmDelete iconOnly label="Delete action item" description="Removes this action item. A task already created from it stays." action={deleteActionItemAction.bind(null, meetingId, item.id)} />
      )}
    </li>
  );
}

export function ActionItems({
  meetingId,
  hasProject,
  projectId,
  isAdmin,
  users,
  items,
}: {
  meetingId: string;
  hasProject: boolean;
  projectId: string | null;
  isAdmin: boolean;
  users: { id: string; name: string }[];
  items: Item[];
}) {
  const [form, setForm] = useState({ text: '', assigneeId: '', dueDate: '' });
  const [pending, run] = useAction();
  return (
    <div className="space-y-3">
      {!hasProject && items.length > 0 && (
        <p className="text-sm text-muted-foreground">Link this meeting to a project first to turn action items into tasks.</p>
      )}
      {items.length > 0 && (
        <ul className="divide-y rounded-xl border">
          {items.map((i) => <ItemRow key={i.id} item={i} meetingId={meetingId} hasProject={hasProject} projectId={projectId} isAdmin={isAdmin} />)}
        </ul>
      )}
      <form
        className="grid gap-2 sm:grid-cols-[1fr_10rem_9.5rem_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => addActionItemAction(meetingId, form), { onSuccess: () => setForm({ text: '', assigneeId: '', dueDate: '' }) });
        }}
      >
        <Input aria-label="Action item" placeholder="Add an action item…" required maxLength={200} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} />
        <NativeSelect aria-label="Action item assignee" value={form.assigneeId} onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}>
          <option value="">Unassigned</option>
          {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </NativeSelect>
        <Input aria-label="Action item due date" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
        <Button type="submit" variant="secondary" disabled={pending}>Add</Button>
      </form>
    </div>
  );
}
