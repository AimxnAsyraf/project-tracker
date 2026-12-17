'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { NativeSelect } from '@/components/native-select';
import { Button } from '@/components/ui/button';
import { projectStatus } from '@/db/schema';
import { PROJECT_STATUS_LABELS } from '@/lib/labels';

type Option = { id: string; name: string };

export function ProjectFilters({ clients, types, users }: { clients: Option[]; types: Option[]; users: Option[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  const select = (key: string, label: string, opts: { value: string; label: string }[], allLabel: string) => (
    <NativeSelect aria-label={label} value={params.get(key) ?? ''} onChange={(e) => set(key, e.target.value)} className="h-8 sm:w-44">
      <option value="">{allLabel}</option>
      {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </NativeSelect>
  );
  const any = ['client', 'type', 'status', 'lead'].some((k) => params.get(k));
  return (
    <div className="mb-5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
      {select('client', 'Filter by client', clients.map((c) => ({ value: c.id, label: c.name })), 'All clients')}
      {select('type', 'Filter by type', types.map((t) => ({ value: t.id, label: t.name })), 'All types')}
      {select('status', 'Filter by status', projectStatus.enumValues.map((s) => ({ value: s, label: PROJECT_STATUS_LABELS[s] })), 'All but archived')}
      {select('lead', 'Filter by lead', users.map((u) => ({ value: u.id, label: u.name })), 'All leads')}
      {any && <Button variant="ghost" size="sm" onClick={() => router.replace(pathname)}>Clear</Button>}
    </div>
  );
}
