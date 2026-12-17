import { notFound } from 'next/navigation';
import { cache } from 'react';
import { getDb } from '@/db';
import { getProject } from '@/features/projects/service';
import { NotFoundError } from '@/lib/errors';

/** Loads a project for any page under /projects/[id]; 404s when it doesn't exist. */
export const loadProject = cache(async (id: string) => {
  try {
    return await getProject(await getDb(), id);
  } catch (err) {
    if (err instanceof NotFoundError) notFound();
    throw err;
  }
});
