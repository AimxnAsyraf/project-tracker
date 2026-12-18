import { notFound } from 'next/navigation';
import { cache } from 'react';
import { getAuthedDb } from '@/lib/auth/authed-db';
import { getMeeting } from '@/features/meetings/service';
import { NotFoundError } from '@/lib/errors';

export const loadMeeting = cache(async (id: string) => {
  try {
    return await getMeeting(await getAuthedDb(), id);
  } catch (err) {
    if (err instanceof NotFoundError) notFound();
    throw err;
  }
});
