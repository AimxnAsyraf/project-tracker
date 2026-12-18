import type { Role } from '@/db/schema';
import { ForbiddenError } from '@/lib/errors';

/** The signed-in team member performing an action. */
export type Actor = { id: string; name: string; email: string; role: Role };

export function assertAdmin(actor: Actor): void {
  if (actor.role !== 'admin') throw new ForbiddenError('Only admins can do this.');
}
