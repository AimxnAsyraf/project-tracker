'use server';

import { mutate, runAction } from '@/lib/action';
import { createDoc, deleteDoc, updateDoc, type DocInput } from './service';

export async function createDocAction(input: DocInput) {
  const { revalidatePath } = await import('next/cache');
  const res = await runAction(async (db, actor) => (await createDoc(db, actor, input)).id);
  if (res.ok) revalidatePath('/', 'layout');
  return res;
}

/** Autosave: no revalidation of the open page, so typing isn't interrupted. */
export async function saveDocAction(id: string, patch: Partial<DocInput>) {
  return runAction(async (db, actor) => {
    const doc = await updateDoc(db, actor, id, patch);
    return doc.updatedAt.toISOString();
  });
}

export async function deleteDocAction(id: string) {
  return mutate(['/'], (db, actor) => deleteDoc(db, actor, id));
}
