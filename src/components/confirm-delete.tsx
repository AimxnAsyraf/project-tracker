'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import type { ActionResult } from '@/lib/action';

/** Admin-only delete button with a confirmation step. Pass `redirectTo` to leave a page that no longer exists. */
export function ConfirmDelete({
  label,
  description,
  action,
  redirectTo,
  iconOnly = false,
}: {
  label: string;
  description: string;
  action: () => Promise<ActionResult<void>>;
  redirectTo?: string;
  iconOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          iconOnly ? (
            <Button variant="ghost" size="icon-sm" aria-label={label} title={label} />
          ) : (
            <Button variant="destructive" size="sm" />
          )
        }
      >
        {iconOnly ? <Trash2 className="size-4" /> : label}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{label}?</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await action();
                if (!res.ok) return void toast.error(res.error);
                setOpen(false);
                toast.success('Deleted.');
                if (redirectTo) router.push(redirectTo);
              })
            }
          >
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
