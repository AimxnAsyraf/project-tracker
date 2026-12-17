'use client';

import { useState } from 'react';
import { ExternalLink, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAction } from '@/components/use-action';
import { setProjectLinksAction } from '@/features/projects/actions';

type Link = { label: string; url: string };

export function LinksEditor({ projectId, initial }: { projectId: string; initial: Link[] }) {
  const [links, setLinks] = useState<Link[]>(initial);
  const [pending, run] = useAction();
  const update = (i: number, patch: Partial<Link>) => setLinks((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const dirty = JSON.stringify(links) !== JSON.stringify(initial);
  return (
    <div className="space-y-3 rounded-xl border p-4">
      {initial.length > 0 && (
        <ul className="space-y-1.5">
          {initial.map((l, i) => (
            <li key={i}>
              <a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium hover:underline">
                {l.label} <ExternalLink className="size-3.5 text-muted-foreground" />
              </a>
            </li>
          ))}
        </ul>
      )}
      <div className="space-y-2">
        {links.map((l, i) => (
          <div key={i} className="flex gap-2">
            <Input aria-label="Link label" placeholder="Figma" className="w-28 shrink-0" value={l.label} onChange={(e) => update(i, { label: e.target.value })} />
            <Input aria-label="Link URL" placeholder="https://…" type="url" value={l.url} onChange={(e) => update(i, { url: e.target.value })} />
            <Button type="button" variant="ghost" size="icon" aria-label="Remove link" onClick={() => setLinks((ls) => ls.filter((_, j) => j !== i))}>
              <X className="size-4" />
            </Button>
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setLinks((ls) => [...ls, { label: '', url: '' }])}>
          <Plus className="size-4" /> Add link
        </Button>
        <Button size="sm" disabled={pending || !dirty} onClick={() => run(() => setProjectLinksAction(projectId, links), { success: 'Links saved.' })}>
          Save links
        </Button>
      </div>
    </div>
  );
}
