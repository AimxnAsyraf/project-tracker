'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { NativeSelect } from '@/components/native-select';

export function ClientFilter({ clients }: { clients: { id: string; name: string }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <div className="mb-5">
      <NativeSelect
        aria-label="Filter by client"
        className="h-8 sm:w-56"
        value={params.get('client') ?? ''}
        onChange={(e) => router.replace(e.target.value ? `${pathname}?client=${e.target.value}` : pathname)}
      >
        <option value="">All clients</option>
        {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </NativeSelect>
    </div>
  );
}
