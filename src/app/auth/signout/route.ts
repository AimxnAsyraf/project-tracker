import { NextResponse, type NextRequest } from 'next/server';
import { E2E_COOKIE, isE2EBypass } from '@/lib/auth/bypass';
import { createSupabaseServerClient } from '@/lib/auth/supabase';

const REASONS = new Set(['not_invited', 'deactivated']);

async function signOut(request: NextRequest) {
  const reason = request.nextUrl.searchParams.get('error');
  const target = new URL('/login', request.url);
  if (reason && REASONS.has(reason)) target.searchParams.set('error', reason);
  const response = NextResponse.redirect(target, { status: 303 });
  if (isE2EBypass()) {
    response.cookies.delete(E2E_COOKIE);
  } else {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  return response;
}

/** GET is used by requireActor's redirect for rejected accounts; POST by the sign-out button. */
export const GET = signOut;
export const POST = signOut;
