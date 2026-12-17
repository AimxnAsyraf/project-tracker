import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { getDb } from '@/db';
import type { Actor } from './actor';
import { E2E_COOKIE, isE2EBypass } from './bypass';
import { resolveSignIn, trustedGoogleEmail } from './sign-in';
import { createSupabaseServerClient } from './supabase';

/** Email of the signed-in Google account, or null. */
export const getSessionEmail = cache(async (): Promise<string | null> => {
  if (isE2EBypass()) return (await cookies()).get(E2E_COOKIE)?.value ?? null;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  return trustedGoogleEmail(data.user);
});

/** The signed-in team member. Redirects to /login when signed out or not on the team list. */
export const requireActor = cache(async (): Promise<Actor> => {
  const email = await getSessionEmail();
  if (!email) redirect('/login');
  const result = await resolveSignIn(await getDb(), email);
  if (!result.ok) redirect(`/auth/signout?error=${result.reason}`);
  return result.actor;
});
