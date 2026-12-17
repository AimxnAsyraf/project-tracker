'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { JSONContent } from '@tiptap/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/native-select';
import { RichTextEditor } from '@/components/rich-text-editor';
import { useAction } from '@/components/use-action';
import type { RichText } from '../service';
import { createMeetingAction, updateMeetingAction } from '../actions';

type Option = { id: string; name: string };
export type MeetingFormValues = {
  title: string;
  startsAt: string; // ISO, or '' for new
  projectId: string;
  clientId: string;
  agenda: RichText;
  notes: RichText;
  attendeeUserIds: string[];
  attendeeContactIds: string[];
};

/** ISO → value for <input type="datetime-local"> in the viewer's timezone. */
function toLocalInput(iso: string) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function MeetingForm({
  meetingId,
  initial,
  projects,
  clients,
  users,
  contacts,
}: {
  meetingId?: string;
  initial: MeetingFormValues;
  projects: (Option & { clientId: string; clientName: string })[];
  clients: Option[];
  users: Option[];
  contacts: (Option & { clientId: string })[];
}) {
  const router = useRouter();
  const [pending, run] = useAction();
  const [form, setForm] = useState({ ...initial, startsAtLocal: toLocalInput(initial.startsAt) });
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const clientContacts = contacts.filter((c) => c.clientId === form.clientId);
  const toggle = (key: 'attendeeUserIds' | 'attendeeContactIds', id: string) =>
    setForm((f) => ({ ...f, [key]: f[key].includes(id) ? f[key].filter((x) => x !== id) : [...f[key], id] }));

  function chooseProject(projectId: string) {
    const project = projects.find((p) => p.id === projectId);
    setForm((f) => ({
      ...f,
      projectId,
      clientId: project ? project.clientId : f.clientId,
      attendeeContactIds: project && project.clientId !== f.clientId ? [] : f.attendeeContactIds,
    }));
  }

  function chooseClient(clientId: string) {
    setForm((f) => {
      const project = projects.find((p) => p.id === f.projectId);
      return {
        ...f,
        clientId,
        projectId: project && project.clientId !== clientId ? '' : f.projectId,
        attendeeContactIds: [],
      };
    });
  }

  const visibleProjects = form.clientId ? projects.filter((p) => p.clientId === form.clientId) : projects;

  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        const { startsAtLocal, ...rest } = form;
        const input = { ...rest, startsAt: startsAtLocal ? new Date(startsAtLocal).toISOString() : '' };
        if (meetingId) {
          run(() => updateMeetingAction(meetingId, input), { success: 'Meeting saved.', onSuccess: () => router.push(`/meetings/${meetingId}`) });
        } else {
          run(() => createMeetingAction(input), { onSuccess: (id) => router.push(`/meetings/${id}`) });
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5 sm:col-span-2">
          <Label htmlFor="m-title">Title</Label>
          <Input id="m-title" required maxLength={160} value={form.title} onChange={(e) => set('title', e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="m-when">Date & time</Label>
          <Input id="m-when" type="datetime-local" required value={form.startsAtLocal} onChange={(e) => set('startsAtLocal', e.target.value)} />
        </div>
        <div className="hidden sm:block" />
        <div className="grid gap-1.5">
          <Label htmlFor="m-client">Client</Label>
          <NativeSelect id="m-client" value={form.clientId} onChange={(e) => chooseClient(e.target.value)}>
            <option value="">— Internal / none —</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="m-project">Project</Label>
          <NativeSelect id="m-project" value={form.projectId} onChange={(e) => chooseProject(e.target.value)}>
            <option value="">— None —</option>
            {visibleProjects.map((p) => <option key={p.id} value={p.id}>{p.name}{form.clientId ? '' : ` · ${p.clientName}`}</option>)}
          </NativeSelect>
        </div>
      </div>

      <fieldset className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2">
        <legend className="px-1 text-sm font-medium">Attendees</legend>
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Team</p>
          {users.map((u) => (
            <label key={u.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 accent-foreground" checked={form.attendeeUserIds.includes(u.id)} onChange={() => toggle('attendeeUserIds', u.id)} />
              {u.name}
            </label>
          ))}
        </div>
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Client contacts</p>
          {!form.clientId ? (
            <p className="text-sm text-muted-foreground">Pick a client to add its contacts.</p>
          ) : clientContacts.length === 0 ? (
            <p className="text-sm text-muted-foreground">This client has no contacts yet.</p>
          ) : (
            clientContacts.map((c) => (
              <label key={c.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-foreground" checked={form.attendeeContactIds.includes(c.id)} onChange={() => toggle('attendeeContactIds', c.id)} />
                {c.name}
              </label>
            ))
          )}
        </div>
      </fieldset>

      <div className="grid gap-1.5">
        <Label>Agenda</Label>
        <RichTextEditor label="Agenda" value={form.agenda as JSONContent | null} onChange={(v) => set('agenda', v as RichText)} placeholder="What will you cover?" minHeight="min-h-24" />
      </div>
      <div className="grid gap-1.5">
        <Label>Notes</Label>
        <RichTextEditor label="Notes" value={form.notes as JSONContent | null} onChange={(v) => set('notes', v as RichText)} placeholder="What was discussed and decided?" minHeight="min-h-48" />
      </div>
      <div>
        <Button type="submit" disabled={pending}>{meetingId ? 'Save meeting' : 'Create meeting'}</Button>
      </div>
    </form>
  );
}
