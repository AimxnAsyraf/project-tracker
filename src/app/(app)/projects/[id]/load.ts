import { notFound } from 'next/navigation';
import { cache } from 'react';
import { getAuthedDb } from '@/lib/auth/authed-db';
import { getProject } from '@/features/projects/service';
import { NotFoundError } from '@/lib/errors';

/** Loads a project for any page under /projects/[id]; 404s when it doesn't exist. */
export const loadProject = cache(async (id: string) => {
  try {
    return await getProject(await getAuthedDb(), id);
  } catch (err) {
    if (err instanceof NotFoundError) notFound();
    throw err;
  }
});
