'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { JSONContent } from '@tiptap/react';
import { toast } from 'sonner';
import { Label } from '@/components/ui/label';
import { ConfirmDelete } from '@/components/confirm-delete';
import { RichTextEditor } from '@/components/rich-text-editor';
import { deleteDocAction, saveDocAction } from '@/features/docs/actions';
import { OwnerSelect } from '@/features/docs/components/owner-select';
import { decodeOwner } from '@/features/docs/owner';

type Option = { id: string; name: string };
type Status = 'saved' | 'unsaved' | 'saving' | 'error';
type Patch = { title?: string; content?: JSONContent; projectId?: string | null; clientId?: string | null };

const LABEL: Record<Status, string> = { saved: 'Saved', unsaved: 'Unsaved changes', saving: 'Saving…', error: "Couldn't save" };

export function DocEditor({
  doc,
  isAdmin,
  clients,
  projects,
}: {
  doc: { id: string; title: string; owner: string; content: JSONContent | null; updatedAt: string };
  isAdmin: boolean;
  clients: Option[];
  projects: (Option & { clientName: string })[];
}) {
  const [title, setTitle] = useState(doc.title);
  const [owner, setOwner] = useState(doc.owner);
  const [status, setStatus] = useState<Status>('saved');
  const pending = useRef<Patch>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(async () => {
    timer.current = null;
    const patch = pending.current;
    pending.current = {};
    if (Object.keys(patch).length === 0) return;
    if (patch.title !== undefined && !patch.title.trim()) {
      setStatus('error');
      return void toast.error('Doc title is required.');
    }
    setStatus('saving');
    const res = await saveDocAction(doc.id, patch).catch(() => ({ ok: false as const, error: "Couldn't save. Check your connection and try again." }));
    if (!res.ok) {
      setStatus('error');
      toast.error(res.error);
      return;
    }
    setStatus(Object.keys(pending.current).length ? 'unsaved' : 'saved');
  }, [doc.id]);

  const queue = useCallback(
    (patch: Patch, delay = 1000) => {
      pending.current = { ...pending.current, ...patch };
      setStatus('unsaved');
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, delay);
    },
    [flush],
  );

  // Save anything pending when leaving the page.
  useEffect(() => {
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (Object.keys(pending.current).length) e.preventDefault();
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      if (timer.current) {
        clearTimeout(timer.current);
        void flush();
      }
    };
  }, [flush]);

  return (
    <article className="mt-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Label htmlFor="doc-owner" className="text-xs text-muted-foreground">Belongs to</Label>
          <OwnerSelect
            id="doc-owner"
            className="h-8 w-56"
            value={owner}
            onChange={(v) => {
              setOwner(v);
              queue(decodeOwner(v), 0);
            }}
            clients={clients}
            projects={projects}
          />
        </div>
        <div className="flex items-center gap-3">
          <span className={status === 'error' ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'} aria-live="polite">
            {LABEL[status]}
          </span>
          {isAdmin && (
            <ConfirmDelete label="Delete doc" description={`Delete “${title}”? This can't be undone.`} action={deleteDocAction.bind(null, doc.id)} redirectTo="/docs" />
          )}
        </div>
      </div>
      <input
        aria-label="Doc title"
        className="w-full bg-transparent text-3xl font-semibold tracking-tight outline-none placeholder:text-muted-foreground"
        value={title}
        maxLength={200}
        placeholder="Untitled"
        onChange={(e) => {
          setTitle(e.target.value);
          queue({ title: e.target.value });
        }}
      />
      <RichTextEditor label="Doc content" value={doc.content} onChange={(content) => queue({ content })} placeholder="Start writing…" minHeight="min-h-96" />
    </article>
  );
}
