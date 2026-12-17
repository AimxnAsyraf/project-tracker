'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAction } from '@/components/use-action';
import { createDocAction } from '@/features/docs/actions';
import { OwnerSelect } from '@/features/docs/components/owner-select';
import { decodeOwner } from '@/features/docs/owner';

type Option = { id: string; name: string };

export function NewDocForm({ clients, projects, initialOwner }: { clients: Option[]; projects: (Option & { clientName: string })[]; initialOwner: string }) {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [owner, setOwner] = useState(initialOwner);
  const [pending, run] = useAction();
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => createDocAction({ title, ...decodeOwner(owner) }), { onSuccess: (id) => router.push(`/docs/${id}`) });
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="d-title">Title</Label>
        <Input id="d-title" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Acme website brief" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="d-owner">Belongs to</Label>
        <OwnerSelect id="d-owner" value={owner} onChange={setOwner} clients={clients} projects={projects} />
      </div>
      <div>
        <Button type="submit" disabled={pending}>Create doc</Button>
      </div>
    </form>
  );
}
