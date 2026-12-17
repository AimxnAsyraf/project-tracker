'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/native-select';

type Option = { id: string; name: string };

export function DocFilters({ clients, projects }: { clients: Option[]; projects: (Option & { clientName: string })[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');

  const push = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  useEffect(() => {
    if ((params.get('q') ?? '') === q) return;
    const t = setTimeout(() => push('q', q.trim()), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="mb-5 flex flex-col gap-2 sm:flex-row">
      <div className="relative sm:w-72">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input type="search" aria-label="Search docs by title" placeholder="Search titles…" className="h-8 pl-8" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <NativeSelect aria-label="Filter by owner" className="h-8 sm:w-60" value={params.get('owner') ?? ''} onChange={(e) => push('owner', e.target.value)}>
        <option value="">All docs</option>
        <option value="company">Company-wide only</option>
        {clients.length > 0 && <optgroup label="Clients">{clients.map((c) => <option key={c.id} value={`client:${c.id}`}>{c.name}</option>)}</optgroup>}
        {projects.length > 0 && <optgroup label="Projects">{projects.map((p) => <option key={p.id} value={`project:${p.id}`}>{p.name}</option>)}</optgroup>}
      </NativeSelect>
    </div>
  );
}
