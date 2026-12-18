import { eq } from 'drizzle-orm';
import type { Db } from '@/db';
import { users } from '@/db/schema';
import type { Actor } from './actor';

export type SignInResult =
  | { ok: true; actor: Actor }
  | { ok: false; reason: 'not_invited' | 'deactivated' };

export const normaliseEmail = (email: string) => email.trim().toLowerCase();

/** Only emails an admin has added, and that are still active, may enter. Never creates users. */
export async function resolveSignIn(db: Db, email: string): Promise<SignInResult> {
  const [user] = await db.select().from(users).where(eq(users.email, normaliseEmail(email))).limit(1);
  if (!user) return { ok: false, reason: 'not_invited' };
  if (!user.active) return { ok: false, reason: 'deactivated' };
  return { ok: true, actor: { id: user.id, name: user.name, email: user.email, role: user.role } };
}

type SessionUser = {
  email?: string | null;
  email_confirmed_at?: string | null;
  app_metadata?: { provider?: string; providers?: string[] } | null;
} | null | undefined;

/** The session's email, only if it came from a confirmed Google sign-in (never email/password). */
export function trustedGoogleEmail(user: SessionUser): string | null {
  if (!user?.email || !user.email_confirmed_at) return null;
  const meta = user.app_metadata ?? {};
  const providers = meta.providers ?? (meta.provider ? [meta.provider] : []);
  if (meta.provider !== 'google' && !providers.includes('google')) return null;
  return user.email;
}
