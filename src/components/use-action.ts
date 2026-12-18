'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';
import type { ActionResult } from '@/lib/action';

/** Runs a server action in a transition; shows its error as a toast, otherwise calls onSuccess. */
export function useAction() {
  const [pending, start] = useTransition();
  function run<T>(
    fn: () => Promise<ActionResult<T>>,
    opts: { success?: string; onSuccess?: (data: T) => void } = {},
  ) {
    start(async () => {
      const res = await fn();
      if (!res.ok) return void toast.error(res.error);
      if (opts.success) toast.success(opts.success);
      opts.onSuccess?.(res.data);
    });
  }
  return [pending, run] as const;
}
