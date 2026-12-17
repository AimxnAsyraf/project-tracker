import { AppShell } from '@/components/app-shell';
import { requireActor } from '@/lib/auth/session';

export default async function AppLayout({ children }: LayoutProps<'/'>) {
  const actor = await requireActor();
  return <AppShell actor={actor}>{children}</AppShell>;
}
