import { notFound } from 'next/navigation';
import { requireActor } from '@/lib/auth/session';

/** For admin-only pages: members get a 404. */
export async function requireAdminPage() {
  const actor = await requireActor();
  if (actor.role !== 'admin') notFound();
  return actor;
}
