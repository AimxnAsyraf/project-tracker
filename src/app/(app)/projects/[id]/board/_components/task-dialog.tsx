'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { NativeSelect } from '@/components/native-select';
import { ConfirmDelete } from '@/components/confirm-delete';
import { useAction } from '@/components/use-action';
import { TASK_STATUSES, priority as priorityEnum, type Priority, type TaskStatus } from '@/db/schema';
import type { TaskCardData } from '@/features/tasks/service';
import { deleteTaskAction, updateTaskAction } from '@/features/tasks/actions';
import { PRIORITY_LABELS, TASK_STATUS_LABELS } from '@/lib/labels';

type Option = { id: string; name: string };
type Form = { title: string; description: string; assigneeId: string; dueDate: string; priority: Priority; status: TaskStatus };

const toForm = (t: TaskCardData): Form => ({
  title: t.title,
  description: t.description ?? '',
  assigneeId: t.assignee?.id ?? '',
  dueDate: t.dueDate ?? '',
  priority: t.priority,
  status: t.status,
});

type DialogProps = {
  projectId: string;
  task: TaskCardData | null;
  users: Option[];
  isAdmin: boolean;
  onClose: () => void;
  extra?: React.ReactNode;
};

export function TaskDialog(props: DialogProps) {
  const { task, onClose } = props;
  return (
    <Dialog open={!!task} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit task</DialogTitle>
        </DialogHeader>
        {task && <TaskForm key={task.id} {...props} task={task} />}
      </DialogContent>
    </Dialog>
  );
}

function TaskForm({ projectId, task, users, isAdmin, onClose, extra }: DialogProps & { task: TaskCardData }) {
  const [form, setForm] = useState<Form>(() => toForm(task));
  const [pending, run] = useAction();
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const assigneeOptions = task.assignee && !users.some((u) => u.id === task.assignee!.id) ? [...users, task.assignee] : users;

  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => updateTaskAction(projectId, task.id, form), { success: 'Task saved.', onSuccess: onClose });
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="t-title">Title</Label>
        <Input id="t-title" required maxLength={200} value={form.title} onChange={(e) => set('title', e.target.value)} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="t-desc">Description</Label>
        <Textarea id="t-desc" rows={4} value={form.description} onChange={(e) => set('description', e.target.value)} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="t-status">Status</Label>
          <NativeSelect id="t-status" value={form.status} onChange={(e) => set('status', e.target.value as TaskStatus)}>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {TASK_STATUS_LABELS[s]}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="t-priority">Priority</Label>
          <NativeSelect id="t-priority" value={form.priority} onChange={(e) => set('priority', e.target.value as Priority)}>
            {priorityEnum.enumValues.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABELS[p]}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="t-assignee">Assignee</Label>
          <NativeSelect id="t-assignee" value={form.assigneeId} onChange={(e) => set('assigneeId', e.target.value)}>
            <option value="">Unassigned</option>
            {assigneeOptions.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="t-due">Due date</Label>
          <Input id="t-due" type="date" value={form.dueDate} onChange={(e) => set('dueDate', e.target.value)} />
        </div>
      </div>
      {extra}
      <DialogFooter className="items-center sm:justify-between">
        {isAdmin ? (
          <ConfirmDelete
            label="Delete task"
            description={`Delete “${task.title}”? This can't be undone.`}
            action={async () => {
              const res = await deleteTaskAction(projectId, task.id);
              if (res.ok) onClose();
              return res;
            }}
          />
        ) : (
          <span />
        )}
        <Button type="submit" disabled={pending}>
          Save task
        </Button>
      </DialogFooter>
    </form>
  );
}
