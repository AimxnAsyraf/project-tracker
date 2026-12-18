'use client';

import Link from 'next/link';
import { Button, buttonVariants } from '@/components/ui/button';

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-14 text-center">
      <p className="font-medium">Something went wrong loading this page.</p>
      <p className="max-w-sm text-sm text-muted-foreground">It may have been changed or deleted by a teammate. Try again, or go back to Projects.</p>
      <div className="flex gap-2">
        <Button onClick={reset}>Try again</Button>
        <Link href="/" className={buttonVariants({ variant: 'outline' })}>Projects</Link>
      </div>
    </div>
  );
}
