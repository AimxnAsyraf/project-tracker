'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const TABS = [
  { slug: 'board', label: 'Board' },
  { slug: 'meetings', label: 'Meetings' },
  { slug: 'docs', label: 'Docs' },
  { slug: 'details', label: 'Details' },
];

export function ProjectTabs({ id }: { id: string }) {
  const pathname = usePathname();
  return (
    <nav className="-mx-4 flex gap-1 overflow-x-auto border-b px-4 md:mx-0 md:px-0" aria-label="Project sections">
      {TABS.map((t) => {
        const href = `/projects/${id}/${t.slug}`;
        const active = pathname.startsWith(href);
        return (
          <Link
            key={t.slug}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              '-mb-px border-b-2 border-transparent px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground',
              active && 'border-foreground font-medium text-foreground',
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
