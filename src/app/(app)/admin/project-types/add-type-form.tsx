'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAction } from '@/components/use-action';
import { createProjectTypeAction } from '@/features/projects/actions';

export function AddTypeForm() {
  const [name, setName] = useState('');
  const [pending, run] = useAction();
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => createProjectTypeAction(name), { onSuccess: () => setName('') });
      }}
    >
      <Input aria-label="New type name" placeholder="e.g. Video" maxLength={40} required value={name} onChange={(e) => setName(e.target.value)} />
      <Button type="submit" disabled={pending}>Add type</Button>
    </form>
  );
}
