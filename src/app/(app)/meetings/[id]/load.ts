import { notFound } from 'next/navigation';
import { cache } from 'react';
import { getDb } from '@/db';
import { getMeeting } from '@/features/meetings/service';
import { NotFoundError } from '@/lib/errors';

export const loadMeeting = cache(async (id: string) => {
  try {
    return await getMeeting(await getDb(), id);
  } catch (err) {
    if (err instanceof NotFoundError) notFound();
    throw err;
  }
});
