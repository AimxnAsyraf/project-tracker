'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAction } from '@/components/use-action';
import { createClientAction } from '@/features/clients/actions';

export function NewClientForm() {
  const router = useRouter();
  const [pending, run] = useAction();
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => createClientAction({ name, notes }), { onSuccess: (id) => router.push(`/clients/${id}`) });
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="client-name">Client name</Label>
        <Input id="client-name" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="client-notes">Notes</Label>
        <Textarea id="client-notes" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <div>
        <Button type="submit" disabled={pending}>Create client</Button>
      </div>
    </form>
  );
}
