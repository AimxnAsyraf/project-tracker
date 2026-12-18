import type { Metadata } from 'next';
import { LoginButton } from './login-button';

export const metadata: Metadata = { title: 'Sign in' };

const ERRORS: Record<string, string> = {
  not_invited: "Your account isn't invited. Ask an admin.",
  deactivated: 'Your account has been deactivated.',
  auth_failed: "Sign-in didn't complete. Please try again.",
};

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const { error } = await searchParams;
  const message = typeof error === 'string' ? ERRORS[error] : undefined;
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Internal</p>
          <h1 className="text-2xl font-semibold tracking-tight">Project Tracker</h1>
          <p className="text-sm text-muted-foreground">Sign in with your team Google account.</p>
        </div>
        {message && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {message}
          </p>
        )}
        <LoginButton />
      </div>
    </main>
  );
}
