'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { FileText, FolderKanban, LogOut, Menu, Settings2, Users, CalendarDays, Building2 } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Actor } from '@/lib/auth/actor';

const NAV = [
  { href: '/', label: 'Projects', icon: FolderKanban },
  { href: '/clients', label: 'Clients', icon: Building2 },
  { href: '/meetings', label: 'Meetings', icon: CalendarDays },
  { href: '/docs', label: 'Docs', icon: FileText },
];
const ADMIN_NAV = [
  { href: '/admin/users', label: 'Team', icon: Users },
  { href: '/admin/project-types', label: 'Project types', icon: Settings2 },
];

function isActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/' || pathname.startsWith('/projects');
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLinks({ actor, onNavigate }: { actor: Actor; onNavigate?: () => void }) {
  const pathname = usePathname();
  const link = (item: (typeof NAV)[number]) => (
    <Link
      key={item.href}
      href={item.href}
      onClick={onNavigate}
      aria-current={isActive(pathname, item.href) ? 'page' : undefined}
      className={cn(
        'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
        isActive(pathname, item.href) && 'bg-muted font-medium text-foreground',
      )}
    >
      <item.icon className="size-4" aria-hidden />
      {item.label}
    </Link>
  );
  return (
    <nav className="flex flex-1 flex-col gap-1" aria-label="Main">
      {NAV.map(link)}
      {actor.role === 'admin' && (
        <>
          <p className="mt-6 px-2.5 pb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground/70">Admin</p>
          {ADMIN_NAV.map(link)}
        </>
      )}
    </nav>
  );
}

function UserFooter({ actor }: { actor: Actor }) {
  return (
    <div className="flex items-center gap-2 border-t pt-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{actor.name}</p>
        <p className="truncate text-xs text-muted-foreground">{actor.email}</p>
      </div>
      <form action="/auth/signout" method="post">
        <Button type="submit" variant="ghost" size="icon" aria-label="Sign out" title="Sign out">
          <LogOut className="size-4" />
        </Button>
      </form>
    </div>
  );
}

export function AppShell({ actor, children }: { actor: Actor; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 border-r bg-muted/30 p-4 md:flex">
        <Link href="/" className="px-2.5 text-base font-semibold tracking-tight">Project Tracker</Link>
        <NavLinks actor={actor} />
        <UserFooter actor={actor} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-2 border-b bg-background/95 px-4 py-2.5 backdrop-blur md:hidden">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger render={<Button variant="ghost" size="icon" aria-label="Open menu" />}>
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent side="left" className="flex w-64 flex-col gap-6 p-4">
              <SheetTitle className="px-2.5">Project Tracker</SheetTitle>
              <NavLinks actor={actor} onNavigate={() => setOpen(false)} />
              <UserFooter actor={actor} />
            </SheetContent>
          </Sheet>
          <span className="font-semibold tracking-tight">Project Tracker</span>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
