'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { createSupabaseBrowserClient } from '@/lib/auth/supabase-browser';

export function LoginButton() {
  const [pending, setPending] = useState(false);
  async function signIn() {
    setPending(true);
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) setPending(false);
  }
  return (
    <Button className="w-full" size="lg" onClick={signIn} disabled={pending}>
      {pending ? 'Redirecting…' : 'Sign in with Google'}
    </Button>
  );
}
