'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/native-select';
import { inviteUserAction, setUserActiveAction, setUserRoleAction } from '@/features/users/actions';
import type { Role } from '@/db/schema';

export function InviteUserForm() {
  const [pending, start] = useTransition();
  const [form, setForm] = useState({ name: '', email: '', role: 'member' as Role });
  return (
    <form
      className="grid gap-3 rounded-xl border p-4 sm:grid-cols-[1fr_1fr_8rem_auto] sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await inviteUserAction(form);
          if (!res.ok) return void toast.error(res.error);
          toast.success(`${form.name} can now sign in.`);
          setForm({ name: '', email: '', role: 'member' });
        });
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="invite-name">Name</Label>
        <Input id="invite-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="invite-email">Google email</Label>
        <Input id="invite-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="invite-role">Role</Label>
        <NativeSelect id="invite-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
          <option value="member">Member</option>
          <option value="admin">Admin</option>
        </NativeSelect>
      </div>
      <Button type="submit" disabled={pending}>Add to team</Button>
    </form>
  );
}

export function UserRow({
  user,
  isSelf,
}: {
  user: { id: string; name: string; email: string; role: Role; active: boolean };
  isSelf: boolean;
}) {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) toast.error(res.error);
    });
  return (
    <tr className={user.active ? '' : 'text-muted-foreground'}>
      <td className="px-4 py-2.5 font-medium">{user.name}{isSelf && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}</td>
      <td className="px-4 py-2.5">{user.email}</td>
      <td className="px-4 py-2.5">
        <NativeSelect
          aria-label={`Role for ${user.name}`}
          value={user.role}
          disabled={pending || isSelf}
          onChange={(e) => run(() => setUserRoleAction(user.id, e.target.value as Role))}
          className="h-8 w-28"
        >
          <option value="member">Member</option>
          <option value="admin">Admin</option>
        </NativeSelect>
      </td>
      <td className="px-4 py-2.5">
        <Button
          size="sm"
          variant={user.active ? 'outline' : 'secondary'}
          disabled={pending || isSelf}
          onClick={() => run(() => setUserActiveAction(user.id, !user.active))}
        >
          {user.active ? 'Deactivate' : 'Reactivate'}
        </Button>
      </td>
    </tr>
  );
}
