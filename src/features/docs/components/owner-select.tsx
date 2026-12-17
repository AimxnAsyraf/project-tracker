'use client';

import { NativeSelect } from '@/components/native-select';

type Option = { id: string; name: string };

export function OwnerSelect({
  id,
  value,
  onChange,
  clients,
  projects,
  className,
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  clients: Option[];
  projects: (Option & { clientName: string })[];
  className?: string;
}) {
  return (
    <NativeSelect id={id} value={value} onChange={(e) => onChange(e.target.value)} className={className}>
      <option value="">Company-wide</option>
      {clients.length > 0 && (
        <optgroup label="Clients">
          {clients.map((c) => <option key={c.id} value={`client:${c.id}`}>{c.name}</option>)}
        </optgroup>
      )}
      {projects.length > 0 && (
        <optgroup label="Projects">
          {projects.map((p) => <option key={p.id} value={`project:${p.id}`}>{p.name} · {p.clientName}</option>)}
        </optgroup>
      )}
    </NativeSelect>
  );
}
