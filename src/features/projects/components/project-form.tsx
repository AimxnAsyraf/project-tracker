'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/native-select';
import { useAction } from '@/components/use-action';
import { projectStatus, type ProjectStatus } from '@/db/schema';
import { PROJECT_STATUS_LABELS } from '@/lib/labels';
import { createProjectAction, updateProjectAction } from '../actions';

type Option = { id: string; name: string };
export type ProjectFormValues = {
  name: string;
  clientId: string;
  leadId: string;
  typeId: string;
  startDate: string;
  deadline: string;
  status: ProjectStatus;
};

export function ProjectForm({
  projectId,
  initial,
  clients,
  users,
  types,
}: {
  projectId?: string;
  initial: ProjectFormValues;
  clients: Option[];
  users: Option[];
  types: Option[];
}) {
  const router = useRouter();
  const [pending, run] = useAction();
  const [form, setForm] = useState(initial);
  const set = <K extends keyof ProjectFormValues>(key: K, value: ProjectFormValues[K]) => setForm((f) => ({ ...f, [key]: value }));

  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (projectId) run(() => updateProjectAction(projectId, form), { success: 'Project saved.', onSuccess: () => router.refresh() });
        else run(() => createProjectAction(form), { onSuccess: (id) => router.push(`/projects/${id}/board`) });
      }}
    >
      <div className="grid gap-1.5 sm:col-span-2">
        <Label htmlFor="p-name">Project name</Label>
        <Input id="p-name" required maxLength={160} value={form.name} onChange={(e) => set('name', e.target.value)} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="p-client">Client</Label>
        <NativeSelect id="p-client" required value={form.clientId} onChange={(e) => set('clientId', e.target.value)}>
          <option value="">Choose a client…</option>
          {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="p-type">Type</Label>
        <NativeSelect id="p-type" value={form.typeId} onChange={(e) => set('typeId', e.target.value)}>
          <option value="">—</option>
          {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="p-lead">Project lead</Label>
        <NativeSelect id="p-lead" value={form.leadId} onChange={(e) => set('leadId', e.target.value)}>
          <option value="">—</option>
          {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="p-status">Status</Label>
        <NativeSelect id="p-status" value={form.status} onChange={(e) => set('status', e.target.value as ProjectStatus)}>
          {projectStatus.enumValues.map((s) => <option key={s} value={s}>{PROJECT_STATUS_LABELS[s]}</option>)}
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="p-start">Start date</Label>
        <Input id="p-start" type="date" value={form.startDate} onChange={(e) => set('startDate', e.target.value)} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="p-deadline">Deadline</Label>
        <Input id="p-deadline" type="date" value={form.deadline} onChange={(e) => set('deadline', e.target.value)} />
      </div>
      <div className="sm:col-span-2">
        <Button type="submit" disabled={pending}>{projectId ? 'Save changes' : 'Create project'}</Button>
      </div>
    </form>
  );
}
