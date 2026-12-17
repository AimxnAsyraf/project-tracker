'use client';

import { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ConfirmDelete } from '@/components/confirm-delete';
import { useAction } from '@/components/use-action';
import {
  addContactAction, deleteContactAction, updateClientAction, updateContactAction,
} from '@/features/clients/actions';

export function ClientDetailsForm({ client }: { client: { id: string; name: string; notes: string } }) {
  const [pending, run] = useAction();
  const [form, setForm] = useState({ name: client.name, notes: client.notes });
  const dirty = form.name !== client.name || form.notes !== client.notes;
  return (
    <form
      className="grid gap-3 rounded-xl border p-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => updateClientAction(client.id, form), { success: 'Client saved.' });
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="client-name">Name</Label>
        <Input id="client-name" required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="client-notes">Notes</Label>
        <Textarea id="client-notes" rows={5} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
      </div>
      <div>
        <Button type="submit" size="sm" disabled={pending || !dirty}>Save</Button>
      </div>
    </form>
  );
}

type ContactForm = { id: string; name: string; role: string; email: string; phone: string };
const EMPTY: ContactForm = { id: '', name: '', role: '', email: '', phone: '' };

function ContactDialog({
  clientId,
  contact,
  trigger,
}: {
  clientId: string;
  contact?: ContactForm;
  trigger: React.ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<ContactForm>(contact ?? EMPTY);
  const [pending, run] = useAction();
  const field = (key: keyof Omit<ContactForm, 'id'>, label: string, type = 'text') => (
    <div className="grid gap-1.5">
      <Label htmlFor={`contact-${key}`}>{label}</Label>
      <Input id={`contact-${key}`} type={type} required={key === 'name'} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </div>
  );
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setForm(contact ?? EMPTY);
      }}
    >
      <DialogTrigger render={trigger} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{contact ? 'Edit contact' : 'Add contact'}</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const { id, ...input } = form;
            run(() => (contact ? updateContactAction(clientId, id, input) : addContactAction(clientId, input)), {
              success: contact ? 'Contact saved.' : 'Contact added.',
              onSuccess: () => setOpen(false),
            });
          }}
        >
          {field('name', 'Name')}
          {field('role', 'Role / title')}
          {field('email', 'Email', 'email')}
          {field('phone', 'Phone', 'tel')}
          <div className="flex justify-end">
            <Button type="submit" disabled={pending}>{contact ? 'Save' : 'Add contact'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ContactsSection({
  clientId,
  contacts,
  isAdmin,
}: {
  clientId: string;
  contacts: ContactForm[];
  isAdmin: boolean;
}) {
  return (
    <div className="space-y-3">
      {contacts.length === 0 ? (
        <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">No contacts yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Name</th>
                <th className="px-4 py-2.5 font-medium">Role</th>
                <th className="px-4 py-2.5 font-medium">Email</th>
                <th className="px-4 py-2.5 font-medium">Phone</th>
                <th className="w-px px-2" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {contacts.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-2.5 font-medium">{c.name}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{c.role || '—'}</td>
                  <td className="px-4 py-2.5">{c.email ? <a className="hover:underline" href={`mailto:${c.email}`}>{c.email}</a> : '—'}</td>
                  <td className="px-4 py-2.5">{c.phone || '—'}</td>
                  <td className="whitespace-nowrap px-2">
                    <ContactDialog
                      clientId={clientId}
                      contact={c}
                      trigger={<Button variant="ghost" size="icon-sm" aria-label={`Edit ${c.name}`}><Pencil className="size-4" /></Button>}
                    />
                    {isAdmin && (
                      <ConfirmDelete iconOnly label={`Delete ${c.name}`} description="This removes the contact from this client." action={deleteContactAction.bind(null, clientId, c.id)} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ContactDialog
        clientId={clientId}
        trigger={<Button variant="outline" size="sm"><Plus className="size-4" /> Add contact</Button>}
      />
    </div>
  );
}
